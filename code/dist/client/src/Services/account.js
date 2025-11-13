export const fetchPaymentMethod = async (id) => {
    try {
        // Fetch payment method details using the payment method ID
        console.log("Fetching payment method with ID:", id);
        const response = await fetch(`http://localhost:4242/payment-method-details/${id}`, {
            method: "get",
            headers: {
                "Content-Type": "application/json",
            },
        });
        console.log("fetchPaymentMethod response status:", response.status);
        if (!response.ok) {
            console.error("Error response from payment-method endpoint:", response);
            const errorText = await response.text().catch(() => "Failed to get response text");
            console.error("Error details:", errorText);
            // Try the server test route to verify connectivity
            console.log("Trying test route to verify server connectivity");
            const testResponse = await fetch(`http://localhost:4242/test-route`).catch(err => {
                console.error("Error with test route:", err);
                return null;
            });
            if (testResponse) {
                console.log("Test route response status:", testResponse.status);
                if (testResponse.ok) {
                    console.log("Test route is working, but payment-method endpoint failed");
                }
            }
            // Try using the proxy approach as a fallback
            console.log("Trying proxy approach as fallback");
            const proxyResponse = await fetch(`/server/payment-method-details/${id}`, {
                method: "get",
                headers: {
                    "Content-Type": "application/json",
                },
            }).catch(err => {
                console.error("Error with proxy approach:", err);
                return null;
            });
            if (proxyResponse && proxyResponse.ok) {
                console.log("Proxy approach succeeded");
                const proxyData = await proxyResponse.json();
                return {
                    customer: {
                        id: proxyData.customer.id,
                        name: proxyData.customer.name,
                        email: proxyData.customer.email,
                    },
                    card: {
                        last4: proxyData.card.last4,
                        exp_month: proxyData.card.exp_month,
                        exp_year: proxyData.card.exp_year,
                    }
                };
            }
            return null;
        }
        const data = await response.json();
        let accountData = {
            customer: {
                id: data.customer.id,
                name: data.customer.name,
                email: data.customer.email,
            },
            card: {
                last4: data.card.last4,
                exp_month: data.card.exp_month,
                exp_year: data.card.exp_year,
            }
        };
        return accountData;
    }
    catch (error) {
        console.error("Error fetching payment method:", error);
        return null;
    }
};
