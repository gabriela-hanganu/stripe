// Initializes the account update page
document.addEventListener('DOMContentLoaded', async () => {
  // Extract the customer ID from the URL
  const pathParts = window.location.pathname.split('/');
  const customer_id = pathParts[pathParts.length - 1];

  // Retrieve customer information and display on the page
  fetchCustomerInfo(customer_id);

  // Get Stripe publishable key
  const { key } = await fetch('/config').then((res) => res.json());
  if (!key) {
    console.error('No publishable key found');
    return;
  }

  // Set up Stripe - window.Stripe is from the included script
  if (typeof window.Stripe !== 'function') {
    console.error('Stripe.js has not loaded properly.');
    return;
  }
  const stripe = window.Stripe(key);

  // Setup checkout button functionality
  const accountUpdateForm = document.getElementById('account-update-form');
  const checkoutButton = document.getElementById('checkout-btn');
  const submitButton = document.getElementById('submit');
  /**
     * @type {any}
     */
  let setupIntentId;
  /**
     * @type {import("@stripe/stripe-js").StripeElements}
     */
  let elements;

  // Handle the checkout button click
  // @ts-ignore
  checkoutButton.addEventListener('click', async (e) => {
    e.preventDefault();
    
    // Get the payment element container
    const paymentElementContainer = document.querySelector('.payment-card-input');
    // @ts-ignore
    paymentElementContainer.style.display = 'block';

    // Show the submit button
    // @ts-ignore
    submitButton.style.display = 'block';
    
    // Disable the checkout button
    // @ts-ignore
    checkoutButton.disabled = true;
    
    try {
      // Create a setup intent to collect the customer's payment details
      const response = await fetch(`/setup-intent/${customer_id}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
      });
      
      const data = await response.json();
      setupIntentId = data.clientSecret;

      // Set up Elements for collecting payment details
      elements = stripe.elements({
        clientSecret: data.setupIntent.client_secret,
      });

      const paymentElement = elements.create('payment');
      paymentElement.mount('#payment-element');
    } catch (error) {
      console.log('Error creating setup intent!', error);
      const errorMessage = document.getElementById('error-message');
      // @ts-ignore
      errorMessage.textContent = error.message || 'An error occurred';
      // @ts-ignore
      errorMessage.classList.add('visible');
    }
  });

  // Handle the submit button click
  // @ts-ignore
  submitButton.addEventListener('click', async (e) => {
    e.preventDefault();
    changeLoadingState(true);

    // Get the form values
    const form = document.getElementById('account-update-form');
    const customerData = {
      // @ts-ignore
      name: form.querySelector('#name').value,
      // @ts-ignore
      email: form.querySelector('#email').value,
    };

    try {
      // Confirm the setup with Stripe
      const { error: stripeError, setupIntent } = await stripe.confirmSetup({
        elements,
        redirect: 'if_required',
      });

      if (stripeError) {
        // @ts-ignore
        document.getElementById('error-message').textContent = stripeError.message;
        // @ts-ignore
        document.getElementById('error-message').classList.add('visible');
        changeLoadingState(false);
        return;
      }

      // Now call our backend to update the account with the payment method
      const response = await fetch(`/account-update/${customer_id}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          payment_method_id: setupIntent.payment_method,
          name: customerData.name,
          email: customerData.email,
        }),
      });

      const result = await response.json();
      if (result.error) {
        throw new Error(result.error.message);
      }

      // Show the success message and hide the form
      // @ts-ignore
      document.querySelector('.payment-view').classList.add('hidden');
      // @ts-ignore
      document.querySelector('.completed-view').classList.remove('hidden');

      // Refresh customer information
      fetchCustomerInfo(customer_id);
    } catch (error) {
      // @ts-ignore
      if (error.message && error.message.includes("email already exists")) {
        // Show the customer-exists-error element
        // @ts-ignore
        document.getElementById('customer-exists-error').style.display = 'block';
      } else {
        // @ts-ignore
        document.getElementById('error-message').textContent = error.message || 'An unknown error occurred';
        // @ts-ignore
        document.getElementById('error-message').classList.add('visible');
      }
    } finally {
      changeLoadingState(false);
    }
  });

  // Handle the form submission for just name/email updates without card changes
  // @ts-ignore
  accountUpdateForm.addEventListener('submit', function (e) {
    e.preventDefault();
    
    if (!setupIntentId) {
      const customerData = {
        // @ts-ignore
        name: e.target.querySelector('#name').value,
        // @ts-ignore
        email: e.target.querySelector('#email').value,
      };

      // Make the API call to update account
      fetch(`/update-payment-details/${customer_id}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          name: customerData.name,
          email: customerData.email,
        }),
      })
        .then((response) => {
          if (response.ok) {
            return response.json();
          } else {
            return response.json().then((data) => {
              throw new Error(data.error.message);
            });
          }
        })
        .then((data) => {
          if (data.error) {
            throw new Error(data.error.message);
          } else {
            // Show success message
            // @ts-ignore
            document.querySelector('.payment-view').classList.add('hidden');
            // @ts-ignore
            document.querySelector('.completed-view').classList.remove('hidden');
            
            // Refresh the customer info
            fetchCustomerInfo(data.customer.id);
          }
        })
        .catch(function (error) {
          if (error.message.includes("email already exists")) {
            // Show the customer-exists-error element
            // @ts-ignore
            document.getElementById('customer-exists-error').style.display = 'block';
          } else {
            const errorMessage = document.getElementById('error-message');
            // @ts-ignore
            errorMessage.textContent = error.message;
            // @ts-ignore
            errorMessage.classList.add('visible');
          }
        });
    }
  });
});

// Function to fetch and display customer information
// @ts-ignore
async function fetchCustomerInfo(customerId) {
  try {
    // Get payment method which includes customer data
    const response = await fetch(`/payment-method/${customerId}`);
    const paymentMethod = await response.json();
    
    if (!paymentMethod || paymentMethod.error) {
      throw new Error(paymentMethod.error || 'Failed to fetch customer information');
    }
    
    const customer = paymentMethod.customer;
    
    // Update the customer information on the page
    // @ts-ignore
    document.getElementById('billing-email').textContent = customer.email || '';
    
    // Also populate the form fields
    // @ts-ignore
    document.getElementById('name').value = customer.name || '';
    // @ts-ignore
    document.getElementById('email').value = customer.email || '';
    
    // Use the card data from payment method
    const card = paymentMethod.card;
    
    if (card) {
      // @ts-ignore
      document.getElementById('card-last4').textContent = card.last4;
      // @ts-ignore
      document.getElementById('card-exp-month').textContent = card.exp_month;
      // @ts-ignore
      document.getElementById('card-exp-year').textContent = card.exp_year;
      // @ts-ignore
      document.getElementById('card-brand').textContent = card.brand || 'Unknown';
    }
  } catch (error) {
    console.error('Error fetching customer info:', error);
  }
}

// Function to change the loading state
// @ts-ignore
function changeLoadingState(isLoading) {
  const submitButton = document.getElementById('submit');
  
  if (isLoading) {
    // @ts-ignore
    submitButton.disabled = true;
    // @ts-ignore
    submitButton.textContent = 'Processing...';
  } else {
    // @ts-ignore
    submitButton.disabled = false;
    // @ts-ignore
    submitButton.textContent = 'Update Account';
  }
}
