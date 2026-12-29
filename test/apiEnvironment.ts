// Set the MSW origin before any shared HTTP module creates its Axios instance.
process.env.NEXT_PUBLIC_API_BASE_URL = "http://localhost:8080";
