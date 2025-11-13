import React from "react";
import { AccountData } from "../types";

export type SignupCompleteProps = {
  account:AccountData;
};

const SignupComplete: React.FC<SignupCompleteProps> = ({
  account
}) => {
  if (account.customer.active) {
    return (
      <div className="lesson-complete">
        <h3 id="signup-status">
          Woohoo!
          {"\n"}
          They are going to call you the shredder
        </h3>
        <p>
          We've created a customer account with an id of{" "}
          <span id="customer-id">{account.customer.id}</span> and saved the card ending
          in <span id="last4">{account.card.last4}</span>
        </p>
        <p>
          Please check your email at <span id="customer_email">{account.customer.email}</span>{" "}
          for a welcome letter.
        </p>
        <button onClick={() => window.location.reload()}>
          Sign up again under a different email address
        </button>
      </div>
    );
  } else {
    return "";
  }
};

export default SignupComplete;
