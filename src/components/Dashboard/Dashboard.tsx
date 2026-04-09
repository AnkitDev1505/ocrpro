import { useQuery } from '@tanstack/react-query';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { StatsCard } from './StatsCard';
import { invoicesApi, customersApi } from '@/lib/api';
import { 
  FileText, 
  Users, 
  TrendingUp, 
  Clock,
  Upload,
  Eye,
  Download,
  MoreVertical
} from 'lucide-react';
import { Skeleton } from '@/components/ui/skeleton';
import { format } from 'date-fns';
import { useState } from 'react';

interface Invoice {
  _id: string;
  customerName: string;
  amount: number;
  status: 'processed' | 'processing' | 'error';
  confidence: number;
  createdAt: string;
  customerId: {
    name: string;
  };
}


export function Dashboard() {
  const [refreshKey, setRefreshKey] = useState(0);
  
  const {
    data: recentInvoices = [],
    isLoading: invoicesLoading,
    error: invoicesError
  } = useQuery({
    queryKey: ['invoices', { limit: 4 }],
    queryFn: () => invoicesApi.list({ limit: 4 }).then(res => res.data),
    retry: false,
  });

  const {
    data: customersData,
    isLoading: customersLoading
  } = useQuery({
    queryKey: ['customers', { limit: 1 }],
    queryFn: () => customersApi.list({ limit: 1 }).then(res => res.data),
  });

  const totalInvoices = recentInvoices.length || 0;
  const activeCustomers = customersData?.length || 0;

  const handleRefresh = () => {
    setRefreshKey(prev => prev + 1);
  };

  if (invoicesError) {
    return (
      <div className="space-y-6">
        <div>
          <h1 className="text-3xl font-bold">Dashboard</h1>
        </div>
        <Card className="p-8 text-center">
          <p className="text-destructive mb-4">Failed to load dashboard data</p>
          <Button onClick={handleRefresh}>Retry</Button>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">Dashboard</h1>
          <p className="text-muted-foreground">
            Welcome back! Here's your OCR processing overview.
          </p>
        </div>
        <div className="flex items-center space-x-2">
          <Button onClick={handleRefresh} variant="outline" size="sm">
            Refresh
          </Button>
          <Button className="gradient-primary">
            <Upload className="w-4 h-4 mr-2" />
            Upload New Files
          </Button>
        </div>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <StatsCard
          title="Total Invoices"
          value={totalInvoices.toLocaleString()}
          change="+12% from last month"
          changeType="positive"
          icon={FileText}
        />
        <StatsCard
          title="Active Customers"
          value={activeCustomers}
          change="+8% from last month"
          changeType="positive"
          icon={Users}
        />
        <StatsCard
          title="Processing Accuracy"
          value="94.2%"
          change="+2.1% from last month"
          changeType="positive"
          icon={TrendingUp}
        />
        <StatsCard
          title="Avg Processing Time"
          value="2.3s"
          change="-0.5s from last month"
          changeType="positive"
          icon={Clock}
        />
      </div>

      {/* Recent Activity */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Recent Invoices */}
        <div className="lg:col-span-2">
          <Card className="p-6">
            <div className="flex items-center justify-between mb-6">
              <h3 className="text-lg font-semibold">Recent Invoices</h3>
              <Button variant="outline" size="sm">
                View All
              </Button>
            </div>
            <div className="space-y-4">
              {invoicesLoading ? (
                Array.from({ length: 4 }).map((_, i) => (
                  <Skeleton key={i} className="h-20 p-4 glass rounded-lg" />
                ))
              ) : recentInvoices.length === 0 ? (
                <div className="text-center py-12">
                  <FileText className="w-12 h-12 text-muted-foreground mx-auto mb-4" />
                  <h4 className="text-lg font-semibold mb-2">No invoices yet</h4>
                  <p className="text-muted-foreground mb-4">Upload your first bill to get started</p>
                  <Button className="gradient-primary">
                    <Upload className="w-4 h-4 mr-2" />
                    Upload Now
                  </Button>
                </div>
              ) : (
                recentInvoices.map((invoice: Invoice) => (
                  <div key={invoice._id} className="flex items-center justify-between p-4 glass rounded-lg">
                    <div className="flex items-center space-x-4">
                      <div className="w-10 h-10 gradient-primary rounded-lg flex items-center justify-center">
                        <FileText className="w-5 h-5 text-white" />
                      </div>
                      <div>
                        <p className="font-medium">{invoice.customerName || invoice.customerId?.name}</p>
                        <p className="text-sm text-muted-foreground">
                          {invoice._id.slice(-8).toUpperCase()} • {format(new Date(invoice.createdAt), 'MMM dd')}
                        </p>
                      </div>
                    </div>
                    <div className="text-right">
                      <p className="font-semibold">₹{invoice.amount?.toLocaleString()}</p>
                      <div className="flex items-center space-x-2">
                        <span className={`inline-block w-2 h-2 rounded-full ${
                          invoice.status === 'processed' ? 'bg-success' :
                          invoice.status === 'processing' ? 'bg-warning' :
                          'bg-destructive'
                        }`} />
                        <span className="text-xs text-muted-foreground capitalize">
                          {invoice.status}
                        </span>
                        <span className="text-xs text-muted-foreground">
                          ({Math.round(invoice.confidence)}%)
                        </span>
                      </div>
                    </div>
                    <Button variant="ghost" size="icon">
                      <MoreVertical className="w-4 h-4" />
                    </Button>
                  </div>
                ))
              )}
            </div>
          </Card>
        </div>

        {/* Quick Actions & Status */}
        <div>
          <Card className="p-6">
            <h3 className="text-lg font-semibold mb-6">Quick Actions</h3>
            <div className="space-y-3">
              <Button variant="outline" className="w-full justify-start">
                <Upload className="w-4 h-4 mr-3" />
                Upload New Invoice
              </Button>
              <Button variant="outline" className="w-full justify-start">
                <Eye className="w-4 h-4 mr-3" />
                Review Pending
              </Button>
              <Button variant="outline" className="w-full justify-start">
                <Download className="w-4 h-4 mr-3" />
                Export Data
              </Button>
              <Button variant="outline" className="w-full justify-start">
                <Users className="w-4 h-4 mr-3" />
                Manage Customers
              </Button>
            </div>
          </Card>

          {/* Processing Status */}
          <Card className="p-6 mt-6">
            <h3 className="text-lg font-semibold mb-4">System Status</h3>
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-sm">OCR Engine</span>
                <div className="flex items-center space-x-2">
                  <div className="w-2 h-2 bg-success rounded-full" />
                  <span className="text-xs text-muted-foreground">Online</span>
                </div>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-sm">Database</span>
                <div className="flex items-center space-x-2">
                  <div className="w-2 h-2 bg-success rounded-full" />
                  <span className="text-xs text-muted-foreground">Connected</span>
                </div>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-sm">Storage</span>
                <div className="flex items-center space-x-2">
                  <div className="w-2 h-2 bg-warning rounded-full" />
                  <span className="text-xs text-muted-foreground">78% Used</span>
                </div>
              </div>
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}

