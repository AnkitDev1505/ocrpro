import express from 'express';
import cors from 'cors';
import multer from 'multer';
import { GoogleGenerativeAI } from '@google/generative-ai';
import axios from 'axios';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import mongoose from 'mongoose';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Load .env file
dotenv.config({ path: path.join(__dirname, '..', '.env') });

// MongoDB connection
const connectDB = async () => {
  try {
    await mongoose.connect(process.env.MONGO_URL);
    console.log('MongoDB connected successfully');
  } catch (error) {
    console.error('MongoDB connection error:', error.message);
    process.exit(1);
  }
};


const app = express();
const PORT = process.env.PORT || 3001;

app.use(cors());
app.use(express.json());
app.use(multer({ storage: multer.memoryStorage() }).single('image'));

const BACKEND_URL = process.env.VITE_BACKEND_URL;
const GEMINI_API_KEY = process.env.GEMINI_API_KEY || process.env.GEMINIAPIKEY;

console.log('Backend URL:', BACKEND_URL);
console.log('Gemini API Key:', GEMINI_API_KEY ? '***' + GEMINI_API_KEY.slice(-4) : 'NOT SET - Add to .env!');

// Import models
import Invoice from './models/Invoice.js';
import Customer from './models/Customer.js';

// Initialize Gemini AI
const genAI = new GoogleGenerativeAI(GEMINI_API_KEY);


// Slow processing - Traditional backend (Hugging Face Space)
// GET /api/invoices - List recent invoices
app.get('/api/invoices', async (req, res) => {
  try {
    const { limit = 10, status } = req.query;
    const query = status ? { status } : {};
    const invoices = await Invoice.find(query)
      .sort({ createdAt: -1 })
      .limit(Number(limit))
      .populate('customerId', 'name email');
    res.json(invoices);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// GET /api/invoices/:id
app.get('/api/invoices/:id', async (req, res) => {
  try {
    const invoice = await Invoice.findById(req.params.id).populate('customerId', 'name email');
    if (!invoice) return res.status(404).json({ error: 'Invoice not found' });
    res.json(invoice);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// POST /api/invoices - Save invoice
app.post('/api/invoices', async (req, res) => {
  try {
    const invoiceData = req.body;
    const invoice = new Invoice(invoiceData);
    await invoice.save();
    res.status(201).json(invoice);
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

// GET /api/customers
app.get('/api/customers', async (req, res) => {
  try {
    const { limit = 20 } = req.query;
    const customers = await Customer.find()
      .sort({ totalInvoices: -1 })
      .limit(Number(limit))
      .lean();
    
    // Add invoice count and total amount
    const customersWithStats = await Promise.all(customers.map(async (customer) => {
      const match = { customerId: customer._id };
      const invoices = await Invoice.find(match);
      const totalInvoices = invoices.length;
      const totalAmount = invoices.reduce((sum, inv) => sum + (inv.amount || 0), 0);
      const lastInvoiceDate = invoices[0]?.createdAt;
      
      return {
        ...customer,
        totalInvoices,
        totalAmount,
        lastInvoiceDate
      };
    }));
    
    res.json(customersWithStats);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// POST /api/customers - Upsert customer
app.post('/api/customers', async (req, res) => {
  try {
    const { name, email, phone, address, customerNumber } = req.body;
    let customer = await Customer.findOne({ 
      $or: [{ name }, { email }, { customerNumber }] 
    });
    
    if (!customer) {
      customer = new Customer({ name, email, phone, address, customerNumber });
    } else {
      customer.name = name;
      customer.email = email;
      customer.phone = phone;
      customer.address = address;
      customer.customerNumber = customerNumber;
      customer.status = 'active';
    }
    
    await customer.save();
    res.status(201).json(customer);
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

app.post('/api/process-slow', async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'No image file provided' });
    }

    const formData = new FormData();
    formData.append('image', req.file.buffer, {
      filename: req.file.originalname,
      contentType: req.file.mimetype,
    });

    const response = await axios.post(`${BACKEND_URL}/bill`, formData, {
      headers: {
        'Content-Type': 'multipart/form-data',
      },
      timeout: 200000,
    });

    // Save to DB (same logic as fast)
    try {
      if (response.data.customerName && response.data.amount) {
        response.data.amount = parseFloat(response.data.amount.replace(/[^0-9.]/g, '') || '0');
        
        const customerData = {
          name: response.data.customerName,
          email: response.data.email,
          phone: response.data.phone,
          address: response.data.address,
          customerNumber: response.data.customerNumber
        };
        const customerRes = await fetch('http://localhost:3001/api/customers', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(customerData)
        });
        const customer = await customerRes.json();
        
        const invoiceData = {
          ...response.data,
          amount: response.data.amount,
          customerId: customer._id,
          confidence: 97,
          status: 'processed'
        };
        const invoiceRes = await fetch('http://localhost:3001/api/invoices', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(invoiceData)
        });
        const invoice = await invoiceRes.json();
        
        response.data.savedInvoice = invoice;
        response.data.customerId = customer._id;
      }
    } catch (dbError) {
      console.error('DB save error:', dbError);
      response.data.dbError = dbError.message;
    }

    res.json(response.data);
  } catch (error) {
    console.error('Slow processing error:', error.message);
    res.status(500).json({
      error: 'Slow processing failed',
      message: error.response?.data || error.message,
    });
  }
});



// Fast processing - Gemini AI API
app.post('/api/process-fast', async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'No image file provided' });
    }

    const base64Image = req.file.buffer.toString('base64');
    const mimeType = req.file.mimetype;

    const model = genAI.getGenerativeModel({ model: 'gemini-2.0-flash-exp' });

    const prompt = `You are an expert bill and invoice analyzer. Analyze this bill/invoice image and extract the following information in JSON format:
    {
      "customerName": "Name of the customer",
      "accountHolder": "Account holder name if different from customer",
      "customerNumber": "Customer account number",
      "billPeriod": "Billing period (e.g., March 2024)",
      "amount": "Total amount due",
      "dueDate": "Payment due date",
      "billNumber": "Invoice/Bill number",
      "discountApplied": "Discount amount if any",
      "taxAmount": "Tax amount",
      "previousBalance": "Previous balance/carryover",
      "currentCharges": "Current period charges",
      "phone": "Phone number if present",
      "email": "Email if present",
      "address": "Address if present"
    }

    Return ONLY valid JSON without any additional text. If a field is not available, use null.`;

    const imagePart = {
      inlineData: {
        data: base64Image,
        mimeType: mimeType,
      },
    };

    const result = await model.generateContent([prompt, imagePart]);
    const response = await result.response;
    const text = response.text();

    // Improved JSON parsing with regex extraction
    let cleanText = text.replace(/```(?:json)?\s*/g, '').replace(/```\s*$/gm, '').trim();
    
    // Extract JSON object using regex if needed
    const jsonMatch = cleanText.match(/\{[\s\S]*\}/);
    if (jsonMatch) {
      cleanText = jsonMatch[0];
    }
    
    let parsedResult;
    try {
      parsedResult = JSON.parse(cleanText);
    } catch (parseError) {
      console.error('JSON parse error:', parseError, 'Raw text:', text);
      parsedResult = {
        rawText: text,
        error: 'Could not parse response as JSON',
        customerName: null,
        accountHolder: null,
        customerNumber: null,
        billPeriod: null,
        amount: null,
        dueDate: null,
        billNumber: null,
        discountApplied: null,
        taxAmount: null,
        previousBalance: null,
        currentCharges: null,
        phone: null,
        email: null,
        address: null,
      };
    }

    // Save to DB: Create customer then invoice
    try {
      if (parsedResult.customerName && parsedResult.amount) {
        // Convert amount to number if string
        parsedResult.amount = parseFloat(parsedResult.amount.replace(/[^0-9.]/g, '') || '0');
        
        // 1. Upsert customer
        const customerData = {
          name: parsedResult.customerName,
          email: parsedResult.email,
          phone: parsedResult.phone,
          address: parsedResult.address,
          customerNumber: parsedResult.customerNumber
        };
        const customerRes = await fetch('http://localhost:3001/api/customers', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(customerData)
        });
        const customer = await customerRes.json();
        
        // 2. Save invoice
        const invoiceData = {
          ...parsedResult,
          amount: parsedResult.amount,
          customerId: customer._id,
          confidence: 95, // from Gemini
          status: parsedResult.error ? 'error' : 'processed'
        };
        const invoiceRes = await fetch('http://localhost:3001/api/invoices', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(invoiceData)
        });
        const invoice = await invoiceRes.json();
        
        parsedResult.savedInvoice = invoice;
        parsedResult.customerId = customer._id;
      }
    } catch (dbError) {
      console.error('DB save error:', dbError);
      parsedResult.dbError = dbError.message;
    }

    res.json(parsedResult);
  } catch (error) {
    console.error('Fast processing error:', error.message);
    res.status(500).json({
      error: 'Fast processing failed',
      message: error.message,
    });
  }
});


await connectDB();

app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
  console.log(`Slow processing: ${BACKEND_URL}`);
  console.log(`Fast processing: Gemini AI`);
});

