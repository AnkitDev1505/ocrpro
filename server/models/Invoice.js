import mongoose from 'mongoose';

const invoiceSchema = new mongoose.Schema({
  customerName: { type: String, required: true },
  accountHolder: String,
  customerNumber: String,
  billPeriod: String,
  amount: { type: Number, required: true },
  dueDate: String,
  billNumber: { type: String, unique: true },
  discountApplied: Number,
  taxAmount: Number,
  previousBalance: Number,
  currentCharges: Number,
  phone: String,
  email: String,
  address: String,
  status: { 
    type: String, 
    enum: ['processed', 'processing', 'error'], 
    default: 'processed' 
  },
  confidence: { type: Number, default: 95 },
  createdAt: { type: Date, default: Date.now },
  customerId: { type: mongoose.Schema.Types.ObjectId, ref: 'Customer' }
}, { 
  timestamps: true 
});

export default mongoose.model('Invoice', invoiceSchema);

