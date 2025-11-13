import { resolve } from "path";
import { Router } from "express";
import { stripeSdk } from "../clients/stripe";
const router = Router();
function isSignupBody(body) {
    return (typeof body.name === "string" &&
        typeof body.email === "string" &&
        typeof body.lessonDateTime === "string");
}
// GET /payment-method-last4?payment_method=pm_xxx
// Returns { last4: '1234' } if found, or 404 if not
router.get("/payment-method-last4", async (req, res) => {
    const paymentMethodId = req.query.payment_method;
    if (!paymentMethodId) {
        return res.status(400).json({ error: { code: "missing_payment_method", message: "Payment method ID is required" } });
    }
    try {
        const pm = await stripeSdk.paymentMethods.retrieve(paymentMethodId);
        if (pm && pm.card && pm.card.last4) {
            // Enforce only one card payment method per customer
            if (pm.customer) {
                const customerId = typeof pm.customer === 'string' ? pm.customer : pm.customer.id;
                const paymentMethods = await stripeSdk.paymentMethods.list({
                    customer: customerId,
                    type: 'card',
                });
                for (const method of paymentMethods.data) {
                    if (method.id !== pm.id) {
                        await stripeSdk.paymentMethods.detach(method.id);
                    }
                }
            }
            return res.json({ last4: pm.card.last4 });
        }
        else {
            return res.status(404).json({ error: { code: "not_found", message: "Card info not found" } });
        }
    }
    catch (e) {
        return res.status(404).json({ error: { code: e?.raw?.code || "stripe_error", message: e?.raw?.message || e.message } });
    }
});
// GET /check-customer?email=...
// Returns { exists: true, customer: {...} } if found, else { exists: false }
router.get("/check-customer", async (req, res) => {
    const email = req.query.email;
    if (!email) {
        return res.status(400).json({ error: { code: "missing_email", message: "Email is required" } });
    }
    try {
        const customers = await stripeSdk.customers.list({ email, limit: 1 });
        if (customers.data.length > 0) {
            const customer = customers.data[0];
            return res.json({ exists: true, customer: { id: customer.id, email: customer.email, name: customer.name } });
        }
        else {
            return res.json({ exists: false });
        }
    }
    catch (e) {
        return res.status(500).json({ error: { code: e?.raw?.code || "stripe_error", message: e?.raw?.message || e.message } });
    }
});
// POST /lessons - Student signup
router.post("/lessons", async (req, res) => {
    if (!isSignupBody(req.body)) {
        return res.status(400).json({ error: { code: "invalid_body", message: "Missing parameters" } });
    }
    const { name, email, lessonDateTime } = req.body;
    try {
        // 1. Check for existing customer
        const customers = await stripeSdk.customers.list({ email, limit: 1 });
        let customer;
        if (customers.data.length > 0) {
            customer = customers.data[0];
            // Update name/email if changed
            await stripeSdk.customers.update(customer.id, { name, email });
            return res.status(400).json({
                error: { code: "customer_exists", message: "A customer with this email already exists." },
                customerId: customer.id
            });
        }
        else {
            // 2. Create customer with metadata
            customer = await stripeSdk.customers.create({
                email,
                name,
                metadata: { first_lesson: lessonDateTime }
            });
        }
        // 3. Create SetupIntent for future payments
        const setupIntent = await stripeSdk.setupIntents.create({
            customer: customer.id,
            payment_method_types: ["card"]
        });
        res.json({
            customerId: customer.id,
            clientSecret: setupIntent.client_secret
        });
    }
    catch (e) {
        res.status(500).json({
            error: {
                code: e?.raw?.code || "stripe_error",
                message: e?.raw?.message || e.message
            }
        });
    }
});
// Fetch payment method details for last4
router.get("/payment-method/:id", async (req, res) => {
    try {
        const pm = await stripeSdk.paymentMethods.retrieve(req.params.id);
        // Ensure only one payment method per customer and update billing details
        if (pm.customer) {
            // List all card payment methods for this customer
            const paymentMethods = await stripeSdk.paymentMethods.list({
                customer: typeof pm.customer === "string" ? pm.customer : pm.customer?.id,
                type: 'card',
            });
            // Detach all except the current one
            let detachedCount = 0;
            for (const method of paymentMethods.data) {
                if (method.id !== pm.id) {
                    console.log(`Detaching old payment method ${method.id} from customer ${typeof pm.customer === "string" ? pm.customer : pm.customer?.id}`);
                    await stripeSdk.paymentMethods.detach(method.id);
                    detachedCount++;
                }
            }
            console.log(`Detached ${detachedCount} old payment methods`);
            // Update payment method billing details with latest customer info
            const customerId = typeof pm.customer === 'string' ? pm.customer : pm.customer?.id;
            if (customerId) {
                const customerObj = await stripeSdk.customers.retrieve(customerId);
                if (customerObj && typeof customerObj !== 'string' && 'name' in customerObj && 'email' in customerObj) {
                    await stripeSdk.paymentMethods.update(pm.id, {
                        billing_details: {
                            name: customerObj.name || undefined,
                            email: customerObj.email || undefined,
                        }
                    });
                }
            }
        }
        res.send(pm);
    }
    catch (e) {
        res.status(404).send({ error: e.message });
        const path = resolve('./public/static-file-error.html');
        res.sendFile(path);
    }
});
// TODO: Integrate Stripe
function isScheduleLessonBody(body) {
    return (typeof body.customer_id === "string" &&
        typeof body.amount === "number" &&
        typeof body.description === "string" &&
        (typeof body.payment_method_id === "string" || typeof body.payment_method_id === "undefined") &&
        (typeof body.return_url === "string" || typeof body.return_url === "undefined"));
}
router.post("/schedule-lesson", async (req, res) => {
    if (!isScheduleLessonBody(req.body)) {
        return res.status(400).send({ error: { code: "invalid_body", message: "Missing or invalid parameters" } });
    }
    const { customer_id, amount, description, payment_method_id, return_url } = req.body;
    try {
        // If payment_method_id is provided, attach and confirm the PaymentIntent
        const paymentIntentParams = {
            customer: customer_id,
            amount,
            currency: 'usd',
            capture_method: 'manual',
            description,
            metadata: { type: 'lessons-payment' },
            automatic_payment_methods: { allow_redirects: 'never', enabled: true }
        };
        // Add return_url if provided
        if (return_url) {
            paymentIntentParams.return_url = return_url;
        }
        if (payment_method_id) {
            paymentIntentParams.payment_method = payment_method_id;
            paymentIntentParams.confirm = true;
            paymentIntentParams.confirmation_method = 'automatic';
        }
        const paymentIntent = await stripeSdk.paymentIntents.create(paymentIntentParams);
        res.json({ payment: paymentIntent });
    }
    catch (e) {
        res.status(500).json({
            error: {
                code: e?.raw?.code || 'stripe_error',
                message: e?.raw?.message || e.message
            }
        });
    }
});
function isCompleteLessonPaymentBody(body) {
    return (typeof body.payment_intent_id === "string" &&
        typeof body.amount === "number");
}
router.post("/complete-lesson-payment", async (req, res) => {
    if (!isCompleteLessonPaymentBody(req.body)) {
        console.log("Invalid body for complete lesson payment");
        return res.status(400).send({ error: { code: "invalid_body", message: "Missing or invalid parameters" } });
    }
    const { payment_intent_id, amount } = req.body;
    try {
        // Capture the PaymentIntent (full or partial amount)
        const captureParams = {};
        if (amount)
            captureParams.amount_to_capture = amount;
        const paymentIntent = await stripeSdk.paymentIntents.capture(payment_intent_id, captureParams);
        res.json({ payment: paymentIntent });
    }
    catch (e) {
        console.error("Error capturing payment intent:", {
            payment_intent_id,
            amount,
            error: e,
            raw: e?.raw
        });
        res.status(500).json({
            error: {
                code: e?.raw?.code || 'stripe_error',
                message: e?.raw?.message || e.message
            }
        });
    }
});
function isRefundLessonBody(body) {
    return (typeof body.payment_intent_id === "string" &&
        typeof body.amount === "number");
}
router.post("/refund-lesson", async (req, res) => {
    console.log("Refund lesson request body:", req.body);
    if (!isRefundLessonBody(req.body)) {
        return res.status(400).send({ error: { code: "invalid_body", message: "Missing or invalid parameters" } });
    }
    const { payment_intent_id, amount } = req.body;
    try {
        const refundParams = {
            payment_intent: payment_intent_id,
            reason: 'requested_by_customer',
        };
        if (amount)
            refundParams.amount = amount;
        const refund = await stripeSdk.refunds.create(refundParams);
        console.log('Refund created:', refund);
        res.json({ refund: refund.id });
    }
    catch (e) {
        res.status(500).json({
            error: {
                code: e?.raw?.code || 'stripe_error',
                message: e?.raw?.message || e.message
            }
        });
    }
});
// List all card payment methods for a customer
router.get('/customer/:id/payment-methods', async (req, res) => {
    try {
        const paymentMethods = await stripeSdk.paymentMethods.list({
            customer: req.params.id,
            type: 'card',
        });
        res.json(paymentMethods);
    }
    catch (e) {
        res.status(500).json({ error: e.message });
    }
});
// GET /calculate-lesson-total
// Returns { total_revenue, processing_fees, net_revenue } for lesson payments in last 36 hours
router.get('/calculate-lesson-total', async (req, res) => {
    try {
        const now = Math.floor(Date.now() / 1000);
        const since = now - 36 * 60 * 60; // 36 hours ago (in seconds)
        // 1. List all PaymentIntents for lessons in last 36 hours
        let paymentIntents = [];
        let starting_after = undefined;
        while (true) {
            const params = {
                limit: 100,
                created: { gte: since, lte: now },
            };
            if (starting_after)
                params.starting_after = starting_after;
            const resp = await stripeSdk.paymentIntents.list(params);
            const lessonPayments = resp.data.filter((pi) => pi.status === 'succeeded' && pi.metadata && pi.metadata.type === 'lessons-payment');
            paymentIntents = paymentIntents.concat(lessonPayments);
            if (!resp.has_more)
                break;
            starting_after = resp.data[resp.data.length - 1].id;
        }
        // 2. For each PaymentIntent, get the associated BalanceTransaction for amount, fee, and refunds
        let payment_total = 0;
        let fee_total = 0;
        let net_total = 0;
        for (const pi of paymentIntents) {
            // Find the charge(s) for this PaymentIntent
            const charges = pi.charges && pi.charges.data ? pi.charges.data : [];
            for (const charge of charges) {
                if (!charge.balance_transaction)
                    continue;
                // Get the balance transaction for this charge
                const bt = await stripeSdk.balanceTransactions.retrieve(charge.balance_transaction);
                payment_total += bt.amount || 0;
                fee_total += bt.fee || 0;
                net_total += (bt.net || 0);
            }
            // Handle refunds (including disputes)
            if (pi.charges && pi.charges.data) {
                for (const charge of pi.charges.data) {
                    if (charge.refunds && charge.refunds.data && charge.refunds.data.length > 0) {
                        for (const refund of charge.refunds.data) {
                            if (refund.balance_transaction) {
                                const rbt = await stripeSdk.balanceTransactions.retrieve(refund.balance_transaction);
                                // Refunds are negative amounts, so add to fees and subtract from net
                                fee_total += rbt.fee || 0;
                                net_total += (rbt.net || 0);
                            }
                        }
                    }
                }
            }
        }
        res.json({
            payment_total,
            fee_total,
            net_total
        });
    }
    catch (e) {
        res.status(500).json({ error: { code: e?.raw?.code || 'stripe_error', message: e?.raw?.message || e.message } });
    }
});
export default router;
