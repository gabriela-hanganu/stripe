import { Elements } from "@stripe/react-stripe-js";
import { Appearance, loadStripe, Stripe } from "@stripe/stripe-js";
import React, { useEffect, useRef, useState } from "react";
import CardSetupForm from "./CardSetupForm";
import { Customer } from "../types";

export type RegistrationFormProps = {
  selected: number;
  details: string;
  stripePromise: Promise<Stripe | null> | null;
};

function getLessonDateTime(selected: number) {
  // This should match your Lessons.tsx logic
  const now = new Date();
  if (selected === 0) {
    now.setDate(now.getDate() + 9);
    now.setHours(15, 0, 0, 0);
  } else if (selected === 1) {
    now.setDate(now.getDate() + 14);
    now.setHours(16, 0, 0, 0);
  } else if (selected === 2) {
    now.setDate(now.getDate() + 21);
    now.setHours(17, 0, 0, 0);
  }
  return now.toISOString();
}

const RegistrationForm: React.FC<RegistrationFormProps> = (props) => {
  const { selected, details } = props;
  const [error, setError] = useState<string | null>(null);
  const [processing, setProcessing] = useState(false);
  const [learnerEmail, setLearnerEmail] =  useState<string>('');
  const [learnerName, setLearnerName] =  useState<string>('');
  const [existingCustomer, setExistingCustomer] = useState<Customer | null>(null);
  const [customerId, setCustomerId] =  useState<string>('');
  const [clientSecret, setClientSecret] = useState(null);
  const stripePromise = useRef<Promise<Stripe | null> | null>(null);

  let appearance: Appearance | null = {theme: 'stripe'};

  const handleChange = async(value:string, field:string) => {
     if (field === "learnerName") setLearnerName(value);
    if (field === "learnerEmail") setLearnerEmail(value);

  }
  useEffect(() => {
    async function fetchStripeKey(){
      if(!stripePromise.current) {
        const res = await fetch("http://localhost:4242/config");
        const{key} = await res.json();
        stripePromise.current = loadStripe(key);
      }
    }
    fetchStripeKey();
  }, []);

const handleClickForPaymentElement = async (e: React.MouseEvent) => {
    if (e) e.preventDefault();
    if(!learnerName || !learnerEmail) {
      setError("Please provide name and email.");
      return;
    }
    setProcessing(true);
    setError(null);
    // setSignupStatus("");

    try{
      // check if customer exists with email
      const searchRes = await fetch(`http://localhost:4242/check-customer?email=${encodeURIComponent(learnerEmail)}`);
      if(searchRes.ok) {
        const searchData = await searchRes.json();
        if(searchData.exists && searchData.customer){
          setExistingCustomer({
            id: searchData.customer.id,
            name: learnerName,
            email: learnerEmail,
            active: false
          });
          setProcessing(false);
          return;
        }
        // setExistingCustomer(customer);
      }
      // if not exists proceed to create setup intent
      // build lesson date string in 'DD Month' format for backed
      const lessonObj = new Date();
      lessonObj.setDate(lessonObj.getDate() +9)
      const day = lessonObj.getDate().toString().padStart(2, '0');
      const month = lessonObj.toLocaleString('default', { month: 'short', timeZone:'America/New_York' });

      const lessonDate = `${day} ${month}`;
      const res = await fetch("http://localhost:4242/create-setup-intent", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: learnerName,
          email: learnerEmail,
          lessonDate
        })
      });
      const data = await res.json();
      if(data.error){
        setExistingCustomer({
          id: data.customer?.id || "",
          name: learnerName,
          email: learnerEmail,
          active: false
        });
        setProcessing(false);
        return;
      }
      if(data.clientSecret && data.customerId) {
        setCustomerId(data.customerId);
        setClientSecret(data.clientSecret);
      }else{
        setError("Failed to create setup intent.");
      }
    }catch(e){
      setError("Failed to create setup intent2.");
    }
    setProcessing(false);
  }

  let body = null;
  if (selected === -1) return body;
  if (clientSecret && stripePromise) {
    const customer:Customer = {
      id: customerId,
      name: learnerName,
      email: learnerEmail,
      active: false
    };
    body = (
      <Elements stripe={stripePromise.current} options={{ clientSecret , appearance,locale:'en-AU'}}>
        {/* <StripePaymentForm showSuccess={showSuccess} setShowSuccess={setShowSuccess} /> */}
        <CardSetupForm  customer={customer} selected={selected} mode="create" details={details} refreshPageData={()=>{}} />
      </Elements>
    );

  } else {
    body = ( 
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
            <label>Name</label>
            <input
              type="text"
              id="name"
              value={learnerName}
              placeholder="Name"
              autoComplete="cardholder"
              className="sr-input"
              required
              onChange={(e) => handleChange(e.target.value, "learnerName")}
            />
          </div>
          <div className="lesson-input-box middle">
            <label>Email</label>
            <input
              type="text"
              id="email"
              value={learnerEmail}
              placeholder="Email"
              autoComplete="cardholder"
              onChange={(e) => handleChange(e.target.value, "learnerEmail")}
              required
            />
          </div>
          <button
            id="checkout-btn"
            disabled={
              !learnerName.trim() ||
              !learnerEmail.trim() ||
              processing
            }
            onClick={handleClickForPaymentElement}
            type="button"
          >
            <span id="button-text">Checkout</span>
          </button>
        </div>
        {existingCustomer && (
          <div
            className="sr-field-error"
            id="customer-exists-error"
            role="alert"
          >
            A customer with that email address already exists. If you'd
            like to update the card on file, please visit {" "}
            <span id="account_link">
              <b>
                <a
                  href={`http://localhost:5173/account-update/${existingCustomer.id}`}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  account update
                </a>
              </b>
            </span>
            <br />
            <span id="error_message_customer_email">
              {existingCustomer.email}
            </span>
            .
          </div>
        )}
      </div>
      {error && existingCustomer === null && (
        <div className="sr-field-error" id="card-errors" role="alert">
          <div className="card-error" role="alert">
            {error}
          </div>
        </div>
      )}
    </div>
    )
  }
  return <div className="lesson-form lesson-payment-element">{body}</div>
};
export default RegistrationForm;
