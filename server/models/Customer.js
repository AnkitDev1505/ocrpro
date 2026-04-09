import mongoose from 'mongoose';

const customerSchema = new mongoose.Schema({
  name: { type: String, required: true },
  email: { type: String, unique: true, sparse: true },
  phone: String,
  address: String,
  customerNumber: { type: String, unique: true, sparse: true },
  totalInvoices: { type: Number, default: 0 },
  totalAmount: { type: Number, default: 0 },
  lastInvoiceDate: Date,
  status: { 
    type: String, 
    enum: ['active', 'inactive'], 
    default: 'active' 
  }
}, { 
  timestamps: true 
});

export default mongoose.model('Customer', customerSchema);

