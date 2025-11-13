
import dotenv from "dotenv";
dotenv.config();

import "./env.js";
import { resolve } from "path";
import cors from "cors";
import { existsSync } from "fs";
import { Request, Response, NextFunction } from 'express';  
import lessonsRouter from './routes/lessons';
import accountRouter from './routes/account';
import reportingRouter from './routes/reporting';

// Express
import express, { json } from "express";

const app = express();

if (!process.env.STATIC_DIR) throw Error("STATIC_DIR not set");
app.use(express.static(process.env.STATIC_DIR));

app.use(
  express.json(
    {
      // Should use middleware or a function to compute it only when
      // hitting the Stripe webhook endpoint.
      verify: (req:Request, res:Response, buf:Buffer) => {
        if (req.originalUrl.startsWith('/webhook')) {
          req.body = buf.toString();
        }
      },
    },
  ),
);
app.use(cors({ origin: true }));

// const asyncMiddleware = fn => (req, res, next) => {
//   Promise.resolve(fn(req, res, next)).catch(next);
// };

app.use(accountRouter);
app.use(lessonsRouter);
app.use(reportingRouter);

// Routes
app.get('/', (req:Request, res:Response) => {
  try {
    const path = resolve(`${process.env.STATIC_DIR}/index.html`);
    if (existsSync(path)) throw Error();
    res.sendFile(path);
  } catch (error) {
    const path = resolve('./public/static-file-error.html');
    res.sendFile(path);
  }
});

// Fetch the Stripe publishable key
//
// Example call:
// curl -X GET http://localhost:4242/config \
//
// Returns: a JSON response of the pubblishable key
//   {
//        key: <STRIPE_PUBLISHABLE_KEY>
//   }
app.get('/config', (req, res) => {
  console.log("Publishable Key: ", process.env.STRIPE_PUBLISHABLE_KEY);
  res.json({ key: process.env.STRIPE_PUBLISHABLE_KEY });
});

function errorHandler(err:any, req:Request, res:Response, next:NextFunction) {  
  res.status(500).send({ error: { message: err.message } });
}

app.use(errorHandler);

app.listen(4242, () => console.log(`Node server listening on port http://localhost:${4242}`));
