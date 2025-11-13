import { Elements } from "@stripe/react-stripe-js";
import { loadStripe, Stripe, StripeElementsOptions } from "@stripe/stripe-js";
import React, { useEffect, useState } from "react";
import CardSetupForm from "./CardSetupForm";
import { Customer } from "../types";

export type UpdateCustomerProps = {
  customer:Customer;
  refreshPageData: () => void;
};

const UpdateCustomer: React.FC<UpdateCustomerProps> = ({
  customer,
  refreshPageData,
}) => {
  const [error, setError] = useState("");
  const [processingCustomerForm, setProcessingCustomerForm] = useState(false);
  const [processingCardDetails, setProcessingCardDetails] = useState(false);
  const [oldEmail, setOldEmail] = useState("");
  const [oldName, setOldName] = useState("");
  const [email, setEmail] = useState("");
  const [name, setName] = useState("");
  const [stripePromise, setStripePromise] = useState<Promise<Stripe | null> | null>(null);
  const [stripeOptions, setStripeOptions] = useState<StripeElementsOptions | undefined>(undefined);
  const [showCustomerDetailsForm, setShowCustomerDetailsForm] = useState(true);
  const [showCardDetailsForm, setShowCardDetailsForm] = useState(true);
  const selected = 1;

  // Integrate Stripe by setting up the Stripe promise and handling the setupIntent
  useEffect(() => {
    // Initialize Stripe when component mounts
    const initializeStripe = async () => {
      try {
        const response = await fetch("http://localhost:4242/config");
        if (!response.ok) {
          throw new Error('Failed to fetch Stripe configuration');
        }
        
        const { key } = await response.json();
        if (key) {
          const stripePromiseInstance = loadStripe(key);
          setStripePromise(stripePromiseInstance);
          console.log("Stripe initialized successfully");
        } else {
          throw new Error('No Stripe public key returned from server');
        }
      } catch (error) {
        console.error('Error initializing Stripe:', error);
        setError('Failed to initialize payment system');
      }
    };
    
    initializeStripe();
  }, []);

  //Get info to load page, User payment information, config API route in vite.config.ts
  useEffect(() => {
    setEmail(customer.email);
    setName(customer.name);
    setOldEmail(customer.email);
    setOldName(customer.name);
    if (email !== "" && name !== "") {
      setProcessingCustomerForm(false);
    }
    async function setUp() {
      const { key} = await fetch("http://localhost:4242/config").then((res) => res.json());
      if (key) {
        const stripePromiseInstance = loadStripe(key);
        setStripePromise(stripePromiseInstance);
        // Pass stripePromiseInstance to another component as needed
      }
    }
    setUp();
  }, []);

  const handleClick = async () => {
    // First check if email or name has changed
    setProcessingCustomerForm(true);
    setError("");
    
    try {
      // Check if email changed and if it's already in use
      if (email !== oldEmail) {
        // Check if email already exists
        const emailCheckResponse = await fetch(`http://localhost:4242/update-payment-details/${customer.id}`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ name, email }),
        });
        
        if (!emailCheckResponse.ok) {
          const errorData = await emailCheckResponse.json();
          setError(errorData.error || "Failed to update customer details");
          setProcessingCustomerForm(false);
          return;
        }
      }
      
      // Get setup intent for card update
      const setupIntentResponse = await fetch(`http://localhost:4242/setup-intent/${customer.id}`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        }
      });
      
      if (!setupIntentResponse.ok) {
        const errorData = await setupIntentResponse.json();
        setError(errorData.error || "Failed to create setup intent");
        setProcessingCustomerForm(false);
        return;
      }
      
      const setupIntentData = await setupIntentResponse.json();
      
      // Initialize Stripe Elements
      setStripeOptions({
        clientSecret: setupIntentData.clientSecret,
        appearance: {
          theme: 'stripe',
        },
      });
      
      // Show card form
      setShowCustomerDetailsForm(false);
      setShowCardDetailsForm(true);
      
    } catch (err: any) {
      console.error('Error in update process:', err);
      setError(err.message || "An error occurred during the update process");
    } finally {
      setProcessingCustomerForm(false);
    }
  };
  
  if (showCustomerDetailsForm) {
    return (
      <div className="lesson-form lesson-payment-element">
        <div className="lesson-desc">
          <h3>Update your Payment details</h3>
          <div className="lesson-info">
            Fill out the form below if you'd like to us to use a new card.
          </div>
          <div className="lesson-grid">
            <div className="lesson-inputs">
              <div className="lesson-input-box">
                <input
                  type="text"
                  id="name"
                  placeholder="Name"
                  autoComplete="cardholder"
                  className="sr-input"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                />
              </div>
              <div className="lesson-input-box">
                <input
                  type="text"
                  id="email"
                  placeholder="Email"
                  autoComplete="cardholder"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </div>
            </div>
            {error ? (
              <div id="card-errors">
                <div
                  className="sr-field-error"
                  id="customer-exists-error"
                  role="alert"
                >
                  {error}
                </div>
              </div>
            ) : null}
          </div>
          
          <button
            id="checkout-btn"
            disabled={processingCustomerForm}
            onClick={handleClick}
          >
            {processingCustomerForm ? (
              <div className="spinner" id="spinner"></div>
            ) : (
              <span id="button-text">Update Payment Method</span>
            )}
          </button>
        
          <div className="lesson-legal-info">
            Your card will not be charged. By registering, you hold a session
            slot which we will confirm within 24 hrs.
          </div>
        </div>
      </div>
      )
  } else {
      return (
        <Elements stripe={stripePromise} options={stripeOptions}>
          <CardSetupForm
            selected={selected}
            mode="update"
            customer={customer}
            refreshPageData={refreshPageData}
          />
        </Elements>
      )
  }
};
export default UpdateCustomer;
