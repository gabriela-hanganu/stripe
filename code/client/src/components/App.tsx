import React, { Suspense } from "react";
import { Routes, Route, BrowserRouter } from "react-router";

import Home from "../pages/Home";
import Lessons from "../pages/Lessons";
import AccountUpdate from "../pages/AccountUpdate";

import "../css/normalize.scss";
import "../css/eco-nav.scss";

const App = () => {
  return (
    <React.StrictMode>
      <Suspense fallback="loading">
        <BrowserRouter>
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/lessons" element={<Lessons />} />
            <Route path="/account-update/:id" element={<AccountUpdate />} />
          </Routes>
        </BrowserRouter>
      </Suspense>
    </React.StrictMode>
  );
};

export default App;
