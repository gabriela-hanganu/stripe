import { APIRequestContext } from "@playwright/test";

const DOMAIN = process.env.DOMAIN || "http://localhost:4242";

export const stripeRequest = async (request, method, route, data?, timeout?: number) => {
  const headers = {
      'Content-Type': 'application/x-www-form-urlencoded',
      'Authorization': `Bearer ${process.env.STRIPE_SECRET_KEY}`
  }
   console.log("Making stripeRequest to:", `${DOMAIN}/${route}`, "with method:", method, "with data:", data);
   try {
     const response = await request.fetch(`${DOMAIN}/${route}`, { headers, method, data, timeout: timeout || 30000 });
     const contentType = response.headers()['content-type'] || '';
     
     if (contentType.includes('json')) {
       return await response.json();
     } else {
       const text = await response.text();
       console.error("Received non-JSON response:", text.substring(0, 200) + "...");
       throw new Error(`API returned non-JSON response. Status: ${response.status()}, Content-Type: ${contentType} for method ${method} on route ${route}`);
     }
   } catch (error) {
     console.error("Error in stripeRequest:", error);
     throw error;
   }
}

export const serverRequest = async (request: APIRequestContext, method, route, data?, timeout?: number) => {
  try {
    console.log(`Making serverRequest to: ${DOMAIN}/${route} with method: ${method}, data:`, data);
    const response = data ? await request.fetch(`${DOMAIN}/${route}`, { data, method, timeout: timeout || 30000 } ): await request.fetch(`${DOMAIN}/${route}`);
    console.log(`Response status: ${response.status()}`);
    
    const contentType = response.headers()['content-type'] || '';
    if (contentType.includes('json')) {
      return await response.json();
    } else {
      const text = await response.text();
      console.error("Received non-JSON response:", text.substring(0, 200) + "...");
      throw new Error(`API returned non-JSON response. Status: ${response.status()}, Content-Type: ${contentType}`);
    }
  } catch (error) {
    console.error("Error in serverRequest:", error);
    throw error;
  }
}