import { Router } from "express";
import { stripeSdk } from "../clients/stripe";
const router = Router();
// Support GET /customers/:customer_id/payment_methods for test compatibility
router.get("/customers/:customer_id/payment_methods", async (req, res) => {
    try {
        const customerId = req.params.customer_id;
        // List all card payment methods for this customer
        const paymentMethods = await stripeSdk.paymentMethods.list({
            customer: customerId,
            type: "card",
        });
        res.json({
            object: "list",
            data: paymentMethods.data,
            has_more: paymentMethods.has_more,
            url: paymentMethods.url,
        });
    }
    catch (e) {
        res.status(500).json({ error: e.message });
    }
});
// TODO: Integrate Stripe
// Milestone 1: Create setup intent for new customer registration
router.post("/create-setup-intent", async (req, res) => {
    const { name, email, customerId, lessonDate } = req.body;
    try {
        // find or create customer
        let customer;
        if (customerId) {
            customer = await stripeSdk.customers.retrieve(customerId);
        }
        else {
            const customers = await stripeSdk.customers.list({ email, limit: 1 });
            if (customers.data.length > 0) {
                customer = customers.data[0];
                //if customer is already active, prevent duplicate registration
                if (customer.metadata?.active === 'true' || customer.metadata?.first_lesson) {
                    return res.status(400).json({
                        error: { code: "customer_exists", message: "A customer with this email already exists." },
                    });
                }
                // Update name/email if changed
                await stripeSdk.customers.update(customer.id, { name, email });
            }
            else {
                // Create customer with active flag
                customer = await stripeSdk.customers.create({
                    email,
                    name,
                    metadata: { active: 'true' }
                });
            }
        }
        //create setup intent for this customer
        const setupIntent = await stripeSdk.setupIntents.create({
            customer: customer.id,
            usage: 'off_session',
            payment_method_types: ["card"]
        });
        //mark customer as active and set first_lesson metadata afer registration
        const metadataUpdate = { active: 'true' };
        if (lessonDate)
            metadataUpdate.first_lesson = lessonDate;
        await stripeSdk.customers.update(customer.id, { metadata: metadataUpdate });
        res.json({
            clientSecret: setupIntent.client_secret,
            customerId: customer.id
        });
    }
    catch (e) {
        res.status(500).json({ error: e.message });
    }
});
// Create setup intent for existing customer (used in account update)
router.post("/setup-intent/:customer_id", async (req, res) => {
    try {
        // Verify customer exists
        const customerId = req.params.customer_id;
        try {
            const customer = await stripeSdk.customers.retrieve(customerId);
            // Create setup intent for this customer
            const setupIntent = await stripeSdk.setupIntents.create({
                customer: customerId,
                usage: 'off_session',
                payment_method_types: ["card"]
            });
            res.json({
                clientSecret: setupIntent.client_secret,
                customerId: customerId
            });
        }
        catch (customerError) {
            console.error("Error retrieving customer:", customerError.message);
            return res.status(404).json({ error: `Customer not found: ${customerError.message}` });
        }
    }
    catch (e) {
        console.error("Error creating setup intent:", e.message);
        res.status(500).json({ error: e.message });
    }
});
// Milestone 3: Managing account info
// Displays the account update page for a given customer
// router.post("/account-update/:customer_id", async (req:Request, res:Response) => {
//   console.log("Serving account update page for customer:", req.params.customer_id);
//   try {
//     const path = resolve(`${process.env.STATIC_DIR}/account-update.html`);
//     console.log("Resolved path:", path);
//     if (!existsSync(path)) throw Error();
//     res.sendFile(path);
//   } catch (error) {
//     const path = resolve('./public/static-file-error.html');
//     res.sendFile(path);
//   }
// });
// Retrieve the customer's default payment method
router.get("/payment-method/:customer_id", async (req, res) => {
    console.log("GET /payment-method/:customer_id called with ID:", req.params.customer_id);
    try {
        const customerId = req.params.customer_id;
        console.log("Looking up payment methods for customer:", customerId);
        // First check if customer exists
        try {
            const customer = await stripeSdk.customers.retrieve(customerId);
            console.log("Customer found:", customer.id);
            // Get all card payment methods for this customer
            const paymentMethods = await stripeSdk.paymentMethods.list({
                customer: customerId,
                type: 'card',
            });
            console.log("Found payment methods:", paymentMethods.data.length);
            if (paymentMethods.data.length === 0) {
                console.log("No payment methods found for customer");
                return res.status(404).json({ error: 'No payment method found' });
            }
            // Return the first (should only be one)
            console.log("Returning payment method:", paymentMethods.data[0].id);
            res.json(paymentMethods.data[0]);
        }
        catch (customerError) {
            console.error("Error retrieving customer:", customerError.message);
            return res.status(404).json({ error: `Customer not found: ${customerError.message}` });
        }
    }
    catch (e) {
        console.error("General error in payment-method endpoint:", e.message);
        res.status(500).json({ error: e.message });
    }
});
function isUpdatePaymentDetailsBody(body) {
    return (typeof body.email === "string" &&
        typeof body.name === "string");
}
router.post("/update-payment-details/:customer_id", async (req, res) => {
    if (!isUpdatePaymentDetailsBody(req.body)) {
        return res.status(400).send({ error: { code: "invalid_body", message: "Missing or invalid parameters" } });
    }
    console.log('updatepm/customer id', req.params.customer_id);
    try {
        const customerId = req.params.customer_id;
        const { name, email } = req.body;
        console.log('updatepm/body', req.body);
        // Update customer object
        await stripeSdk.customers.update(customerId, { name, email });
        // Update billing details on the payment method
        const paymentMethods = await stripeSdk.paymentMethods.list({
            customer: customerId,
            type: 'card',
        });
        console.log('updatepm/paymentMethods', paymentMethods);
        if (paymentMethods.data.length > 0) {
            await stripeSdk.paymentMethods.update(paymentMethods.data[0].id, {
                billing_details: { name, email }
            });
        }
        res.json({ success: true });
    }
    catch (e) {
        res.status(500).json({ error: e.message });
    }
});
function isAccountUpdateBody(body) {
    return (typeof body.name === "string" &&
        typeof body.email === "string" &&
        typeof body.payment_method_id === "string");
}
// Simple test route to verify the router is working
router.get("/test-route", (req, res) => {
    console.log("Test route was called");
    res.json({ message: "Test route is working" });
});
// Get payment method ID for a customer
router.get("/get-payment-method-id/:customer_id", async (req, res) => {
    console.log("GET /get-payment-method-id/:customer_id called with ID:", req.params.customer_id);
    try {
        const customerId = req.params.customer_id;
        // Get all card payment methods for this customer
        const paymentMethods = await stripeSdk.paymentMethods.list({
            customer: customerId,
            type: 'card',
        });
        if (paymentMethods.data.length === 0) {
            console.log("No payment methods found for customer");
            return res.status(404).json({ error: 'No payment method found' });
        }
        const paymentMethodId = paymentMethods.data[0].id;
        console.log("Found payment method ID:", paymentMethodId);
        res.json({ paymentMethodId });
    }
    catch (e) {
        console.error("Error getting payment method ID:", e.message);
        res.status(500).json({ error: e.message });
    }
});
// Get details for a specific payment method
router.get("/payment-method-details/:payment_method_id", async (req, res) => {
    console.log("GET /payment-method-details/:payment_method_id called with ID:", req.params.payment_method_id);
    try {
        const paymentMethodId = req.params.payment_method_id;
        // Retrieve the payment method
        const paymentMethod = await stripeSdk.paymentMethods.retrieve(paymentMethodId);
        if (!paymentMethod) {
            return res.status(404).json({ error: 'Payment method not found' });
        }
        // Get customer details
        const customer = await stripeSdk.customers.retrieve(paymentMethod.customer);
        // Return formatted response
        res.json({
            customer: {
                id: customer.id,
                name: customer.name || '',
                email: customer.email || '',
            },
            card: {
                last4: paymentMethod.card?.last4 || '',
                exp_month: paymentMethod.card?.exp_month || 0,
                exp_year: paymentMethod.card?.exp_year || 0,
            }
        });
    }
    catch (e) {
        console.error("Error retrieving payment method details:", e.message);
        res.status(500).json({ error: e.message });
    }
});
// Retrieve customer details including their payment method
router.get("/customer-details/:customer_id", async (req, res) => {
    console.log("GET /customer-details/:customer_id called with ID:", req.params.customer_id);
    try {
        const customerId = req.params.customer_id;
        console.log("Looking up details for customer:", customerId);
        // First check if customer exists
        try {
            const customerData = await stripeSdk.customers.retrieve(customerId);
            console.log("Customer found:", customerData.id);
            // Get all card payment methods for this customer
            const paymentMethods = await stripeSdk.paymentMethods.list({
                customer: customerId,
                type: 'card',
            });
            console.log("Found payment methods:", paymentMethods.data.length);
            if (paymentMethods.data.length === 0) {
                console.log("No payment methods found for customer");
                return res.status(404).json({ error: 'No payment method found' });
            }
            // Get payment method details
            const paymentMethod = paymentMethods.data[0];
            // Return customer details along with card information
            res.json({
                customer: {
                    id: customerData.id,
                    name: customerData.name || '',
                    email: customerData.email || '',
                },
                card: {
                    last4: paymentMethod.card?.last4,
                    exp_month: paymentMethod.card?.exp_month,
                    exp_year: paymentMethod.card?.exp_year,
                }
            });
        }
        catch (customerError) {
            console.error("Error retrieving customer:", customerError.message);
            return res.status(404).json({ error: `Customer not found: ${customerError.message}` });
        }
    }
    catch (e) {
        console.error("General error in customer-details endpoint:", e.message);
        res.status(500).json({ error: e.message });
    }
});
// Handle account updates
router.post("/account-update/:customer_id", async (req, res) => {
    // Allow both direct body parameters and the more structured format
    const customerId = req.params.customer_id;
    const { name, email, payment_method_id: paymentMethodId } = req.body;
    if (!name || !email || !paymentMethodId) {
        return res.status(400).send({ error: { code: "invalid_body", message: "Missing required parameters: name, email, and payment_method_id" } });
    }
    try {
        // Update customer object
        await stripeSdk.customers.update(customerId, { name, email });
        // Update billing details on the payment method
        await stripeSdk.paymentMethods.update(paymentMethodId, {
            billing_details: { name, email }
        });
        try {
            // List all card payment methods for this customer
            const paymentMethods = await stripeSdk.paymentMethods.list({
                customer: customerId,
                type: 'card',
            });
            console.log(`Found ${paymentMethods.data.length} payment methods for customer ${customerId}`);
            // Detach all payment methods except the current one
            let detachedMethods = 0;
            for (const method of paymentMethods.data) {
                if (method.id !== paymentMethodId) {
                    console.log(`Detaching old payment method ${method.id} for customer ${customerId}`);
                    await stripeSdk.paymentMethods.detach(method.id);
                    detachedMethods++;
                }
            }
            console.log(`Successfully detached ${detachedMethods} old payment methods`);
        }
        catch (detachError) {
            // Just log the error but don't fail the entire operation
            console.error("Error while detaching old payment methods:", detachError);
            // Continue with the operation since updating the payment method was successful
        }
        res.json({ success: true });
    }
    catch (e) {
        console.error("Error updating account:", e);
        res.status(500).json({ error: e.message });
    }
});
// Milestone 3: '/delete-account'
// Deletes a customer object if there are no uncaptured payment intents for them.
//
// Parameters:
//   customer_id: the id of the customer to delete
//
// Example request
//   curl -X POST http://localhost:4242/delete-account/:customer_id \
//
// Returns 1 of 3 responses:
// If the customer had no uncaptured charges and was successfully deleted returns the response:
//   {
//        deleted: true
//   }
//
// If the customer had uncaptured payment intents, return a list of the payment intent ids:
//   {
//     uncaptured_payments: ids of any uncaptured payment intents
//   }
//
// If there was an error:
//  {
//    error: {
//        code: e.error.code,
//        message: e.error.message
//      }
//  }
//
router.post("/delete-account/:customer_id", async (req, res) => {
    try {
        const customerId = req.params.customer_id;
        // Check for uncaptured payment intents
        const paymentIntents = await stripeSdk.paymentIntents.list({
            customer: customerId,
            limit: 100,
        });
        console.log('All paymentIntents for customer', customerId, paymentIntents.data.map(pi => ({ id: pi.id, status: pi.status, amount: pi.amount, capture_method: pi.capture_method })));
        const uncaptured = paymentIntents.data.filter(pi => pi.status === 'requires_capture');
        console.log('Uncaptured payment intents:', uncaptured.map(pi => ({ id: pi.id, status: pi.status, amount: pi.amount, capture_method: pi.capture_method })));
        if (uncaptured.length > 0) {
            return res.json({ uncaptured_payments: uncaptured.map(pi => pi.id) });
        }
        // Delete the customer
        const deleted = await stripeSdk.customers.del(customerId);
        res.json({ deleted: deleted.deleted });
    }
    catch (e) {
        res.status(500).json({ error: e.message });
    }
});
export default router;
