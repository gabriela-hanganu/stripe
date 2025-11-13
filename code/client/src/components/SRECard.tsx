import React from "react";
import { Link } from "react-router";

export type SRECardProps = {
  id: string;
  title: string;
  desc: string;
  img: string;
  route: string;
};

//Home item card
const SRECard: React.FC<SRECardProps> = ({ id, title, desc, img, route }) => {
  return (
    <div className="sr-item">
      <div className="eco-product-img">
        
        <img src={img} alt="" />
      </div>
      <div className="sr-item-text">{title}</div>
      <div className="eco-desc-text">{desc}</div>
      <Link to={route}>
        <button id={id}>Sign Up</button>
      </Link>
    </div>
  );
};

export default SRECard;
