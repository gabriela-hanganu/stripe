import React, { useEffect, useState } from "react";
import { useParams } from "react-router";
import Header from "../components/Header";
import UpdateCustomer from "../components/UpdateCustomer";
import "../css/lessons.scss";
import { fetchPaymentMethod } from "../Services/account";
import { AccountData } from "../types";

//Component responsable to update user's info.
const AccountUpdate = () => {
  const params = useParams<{ id?: string }>();
  const id = params.id ?? "";
  const [data, setData] = useState<AccountData | null>(null);

  //Get info to load page, User payment information, config API route in package.json "proxy"
  useEffect(() => {
    const setup = async () => {
      if (id === "") {
        console.error("No customer ID provided in URL");
        return;
      }
      
      // First get the payment method ID for this customer
      try {
        console.log("Getting payment method ID for customer:", id);
        const pmResponse = await fetch(`http://localhost:4242/get-payment-method-id/${id}`);
        console.log("get-payment-method-id response status:", pmResponse);
        if (!pmResponse.ok) {
          console.error("Failed to get payment method ID for customer:", id);
          return;
        }
        
        const { paymentMethodId } = await pmResponse.json();
        console.log("Fetching details for payment method ID:", paymentMethodId);
        
        // Now use the payment method ID to fetch details
        const result = await fetchPaymentMethod(paymentMethodId);
        if (result !== null) {
          console.log("Payment method fetched successfully:", result);
          setData(result);
        } else {
          console.error("Failed to fetch payment method details");
        }
      } catch (error) {
        console.error("Error in setup process:", error);
      }
    };
    setup();
  }, [id]);

  const refreshPageData = async () => {
    try {
      // Get the latest payment method ID
      const pmResponse = await fetch(`http://localhost:4242/get-payment-method-id/${id}`);
      
      if (!pmResponse.ok) {
        console.error("Failed to get payment method ID during refresh");
        return;
      }
      
      const { paymentMethodId } = await pmResponse.json();
      console.log("Refreshing data for payment method ID:", paymentMethodId);
      
      const result = await fetchPaymentMethod(paymentMethodId);
      if (result !== null) {
        console.log("Data refreshed successfully");
        setData(result);
      } else {
        console.error("Failed to refresh payment method data");
      }
    } catch (error) {
      console.error("Error refreshing page data:", error);
    }
  };

  return (
    <main className="main-lessons">
      <Header selected=""/>
      {data ? (
        <div>
          <div className="eco-items" id="account-information">
            <p>
              Customer Name:&nbsp;&nbsp;
              <span id="customer-name">{data.customer.name}</span>
            </p>
            <h3>Account Details</h3>
            <h4>Current Account information</h4>
            <h5>We have the following card information on file for you: </h5>
            <p>
              Billing Email:&nbsp;&nbsp;
              <span id="billing-email">{data.customer.email}</span>
            </p>
            
            <p>
              Card Exp Month:&nbsp;&nbsp;
              <span id="card-exp-month">{data.card.exp_month}</span>
            </p>
            <p>
              Card Exp Year:&nbsp;&nbsp;
              <span id="card-exp-year">{data.card.exp_year}</span>
            </p>
            <p>
              Card last 4:&nbsp;&nbsp;
              <span id="card-last4">{data.card.last4}</span>
            </p>
          </div>
          <UpdateCustomer
            customer={data.customer}
            refreshPageData={refreshPageData}
          />
        </div>
      ) : (
        <div className="eco-items" id="account-information">
          <h3>Account not found!</h3>
          <p>We couldn't find account information for the provided customer ID: {id}</p>
          <p>Please check that the customer exists and has a payment method attached.</p>
        </div>
      )}
    </main>
  );
};

export default AccountUpdate;
