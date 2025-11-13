import type { StripePaymentElementOptions } from "@stripe/stripe-js";
import {
  PaymentElement, useElements, useStripe
} from "@stripe/react-stripe-js";
import React, { useState } from "react";
import SignupComplete from "./SignupComplete";
import { AccountData, Customer } from "../types";

export type CardSetupFormProps = {
  selected: number;
  mode: "update" | "create" | string;
  details?: string;
  customer: Customer;
  refreshPageData: () => void;
};

const CardSetupForm: React.FC<CardSetupFormProps> = ({
  selected,
  mode,
  details,
  customer,
  refreshPageData
}) => {
  const [paymentSucceeded, setPaymentSucceeded] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [processing, setProcessing] = useState(false);
  const [last4, setLast4] = useState(null);


  const stripe = useStripe();
  const elements = useElements();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setProcessing(true);
    setError(null);

    if (!stripe || !elements) {
      setError("Stripe.js has not loaded.");
      setProcessing(false);
      return;
    }

    try{
    const result = await stripe.confirmSetup({
      elements,
      confirmParams: {
        // Optionally, you can pass a return_url here
        payment_method_data: {
          billing_details: {
            name: customer.name,
            email: customer.email
          }
        },
      },
      redirect: 'if_required',
    });

    if (result.error) {
      setError(result.error.message || "Payment failed.");
      setProcessing(false);
    } else {
      // get last4 from payment method
      let last4Value = "0000";
      let paymentMethodId = null
      if (result.setupIntent && result.setupIntent.payment_method) {
        try{
          paymentMethodId = result.setupIntent.payment_method as string;
          console.log("Fetching last4 for payment method:", paymentMethodId);
          const response = await fetch(`http://localhost:4242/payment-method-last4?payment_method=${paymentMethodId}`);
          console.log("Response status for payment-method-last4:", response.status);
          if(response.ok){
            const data = await response.json();
            console.log("Last4 data received:", data);
            if(data.last4) last4Value = data.last4;
          } else {
            console.error("Error response from payment-method-last4:", await response.text().catch(() => "Failed to get response text"));
          }
        }catch(e:any){
          //fallback to default last4Value
          console.error("Error fetching last4:", e);
        }
      }
      //update account info with new payment method, but only when in update mode
      if(paymentMethodId && mode === "update"){
        console.log("Update mode detected, updating account for customer:", customer.id, "with payment method:", paymentMethodId);
        const res = await fetch(`http://localhost:4242/account-update/${customer.id}`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            name: customer.name,
            email: customer.email,
            customerId: customer.id,
            payment_method_id: paymentMethodId
          }),
        });
        console.log("Response status for account-update:", res.status);
        if(!res.ok){
          let errorMessage;
          try {
            const errorData = await res.json();
            console.error("Error updating account:", errorData);
            errorMessage = errorData?.error?.message || "Account update failed.";
          } catch (err) {
            const textResponse = await res.text().catch(() => "Failed to get response text");
            console.error("Error updating account (non-JSON response):", textResponse);
            errorMessage = "Account update failed with non-JSON response.";
          }
          setError(errorMessage);
          setProcessing(false);
          return;
        }
        
        // The account-update endpoint handles detaching old payment methods in update mode
        console.log("Account updated successfully with new payment method");
        
        // Wait a moment to ensure the payment method is fully attached on Stripe's side
        await new Promise(resolve => setTimeout(resolve, 1000));
      } else if (paymentMethodId && mode === "create") {
        console.log("Create mode detected, skipping account update since this is initial creation");
      } else if (paymentMethodId) {
        console.log(`Unrecognized mode: ${mode}, proceeding with caution without account update`);
      }
      setLast4(last4Value as any);
      setPaymentSucceeded(true);
      setProcessing(false);
      refreshPageData();
    }
  }catch(e:any){
    setError(e?.message || "Unexpected error.");
    setProcessing(false);
  }
   };

  if (selected === -1) return null;
  if (paymentSucceeded) {
    let updatedCustomer = {...customer};
    updatedCustomer.active = true;
    const accountData:AccountData = {
      customer: updatedCustomer,
      card: {
        last4: last4 ? last4 : "0000",
        exp_month: 0,
        exp_year: 0
      }
    }
    return (
      <div className={`lesson-form lesson-payment-element`}>
        <SignupComplete account={accountData} />
      </div>
    );
  }

  return (
    <div className={`lesson-form lesson-payment-element`}>
      <div className={`lesson-desc`}>
        <h3>Registration details</h3>
        <div id="summary-table" className="lesson-info">
          {details}
        </div>
        <div className="lesson-legal-info">
          Your card will not be charged. By registering, you hold a session
          slot which we will confirm within 24 hrs.
        </div>
        <div className="lesson-grid">
          <div className="lesson-inputs">
            <div className="lesson-input-box first">
              <span>{customer.name} ({customer.email})</span>
            </div>
            <div className="lesson-payment-element">
              <form onSubmit={handleSubmit}>
                <PaymentElement />
                <button id="submit" type="submit" disabled={processing}>
                  {processing ? 'Processing...' : 'Confirm Card'}
                </button>
              </form>
            </div>
          </div>
        </div>
        {error && (
          <div className="sr-field-error" id="card-errors" role="alert">
            <div className="card-error" role="alert">
              {error}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
export default CardSetupForm;

