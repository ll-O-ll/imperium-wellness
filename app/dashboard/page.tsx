"use client"

import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Badge } from "@/components/ui/badge"
import { Package, CreditCard, Tag, TrendingUp, Users, DollarSign, Clock } from "lucide-react"

export default function AdminDashboard() {
  return (
    <div className="flex-1 space-y-6 p-8 pt-10 mt-16 max-w-7xl mx-auto w-full">
      <div className="flex items-center justify-between space-y-2">
        <h2 className="text-3xl font-serif font-bold tracking-tight">Imperium Admin Hub</h2>
        <div className="flex items-center space-x-2">
          <Button>Download Reports</Button>
        </div>
      </div>
      
      {/* Overview Metric Cards */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Revenue</CardTitle>
            <DollarSign className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">$45,231.89</div>
            <p className="text-xs text-muted-foreground">+20.1% from last month</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Active Orders</CardTitle>
            <Package className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">+235</div>
            <p className="text-xs text-muted-foreground">+180 fulfillment today</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Pending Payments</CardTitle>
            <CreditCard className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">12</div>
            <p className="text-xs text-muted-foreground">Requires manual capture</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Active Promos</CardTitle>
            <TrendingUp className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">2</div>
            <p className="text-xs text-muted-foreground">Summer Sale ends soon</p>
          </CardContent>
        </Card>
      </div>

      {/* Main Tabs */}
      <Tabs defaultValue="orders" className="space-y-4">
        <TabsList className="bg-muted/50 p-1">
          <TabsTrigger value="orders" className="flex items-center gap-2">
            <Package className="h-4 w-4" /> Orders
          </TabsTrigger>
          <TabsTrigger value="payments" className="flex items-center gap-2">
            <CreditCard className="h-4 w-4" /> Payments
          </TabsTrigger>
          <TabsTrigger value="promotions" className="flex items-center gap-2">
            <Tag className="h-4 w-4" /> Promotions
          </TabsTrigger>
        </TabsList>

        {/* Orders Tab */}
        <TabsContent value="orders" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Recent Orders</CardTitle>
              <CardDescription>
                Track and fulfill customer orders. View shipping status and details.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Order ID</TableHead>
                    <TableHead>Customer</TableHead>
                    <TableHead>Date</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-right">Amount</TableHead>
                    <TableHead></TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  <TableRow>
                    <TableCell className="font-medium">#IMP-3092</TableCell>
                    <TableCell>Alex Rivera</TableCell>
                    <TableCell>Today, 10:42 AM</TableCell>
                    <TableCell>
                      <Badge variant="outline" className="bg-yellow-500/10 text-yellow-500 border-yellow-500/20">Processing</Badge>
                    </TableCell>
                    <TableCell className="text-right">$142.00</TableCell>
                    <TableCell className="text-right">
                      <Button variant="ghost" size="sm">Fulfill</Button>
                    </TableCell>
                  </TableRow>
                  <TableRow>
                    <TableCell className="font-medium">#IMP-3091</TableCell>
                    <TableCell>Sarah Jenkins</TableCell>
                    <TableCell>Yesterday</TableCell>
                    <TableCell>
                      <Badge variant="outline" className="bg-emerald-500/10 text-emerald-500 border-emerald-500/20">Shipped</Badge>
                    </TableCell>
                    <TableCell className="text-right">$84.00</TableCell>
                    <TableCell className="text-right">
                      <Button variant="ghost" size="sm">Track</Button>
                    </TableCell>
                  </TableRow>
                  <TableRow>
                    <TableCell className="font-medium">#IMP-3090</TableCell>
                    <TableCell>Michael Chang</TableCell>
                    <TableCell>Yesterday</TableCell>
                    <TableCell>
                      <Badge variant="outline" className="bg-blue-500/10 text-blue-500 border-blue-500/20">Delivered</Badge>
                    </TableCell>
                    <TableCell className="text-right">$210.00</TableCell>
                    <TableCell className="text-right">
                      <Button variant="ghost" size="sm" disabled>Done</Button>
                    </TableCell>
                  </TableRow>
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Payments Tab */}
        <TabsContent value="payments" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Payment Processing</CardTitle>
              <CardDescription>
                Manage financial transactions from Stripe, refunds, and manual captures.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Transaction</TableHead>
                    <TableHead>Order Reference</TableHead>
                    <TableHead>Method</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-right">Amount</TableHead>
                    <TableHead></TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  <TableRow>
                    <TableCell className="font-medium">pi_3NpK...</TableCell>
                    <TableCell>#IMP-3093</TableCell>
                    <TableCell className="flex items-center gap-2"><CreditCard className="h-4 w-4" /> Visa •••• 4242</TableCell>
                    <TableCell>
                      <Badge variant="outline" className="bg-yellow-500/10 text-yellow-500 border-yellow-500/20 flex items-center w-fit gap-1"><Clock className="h-3 w-3" /> Pending</Badge>
                    </TableCell>
                    <TableCell className="text-right">$320.00</TableCell>
                    <TableCell className="text-right">
                      <Button variant="default" size="sm" className="bg-emerald-600 hover:bg-emerald-700">Capture</Button>
                    </TableCell>
                  </TableRow>
                  <TableRow>
                    <TableCell className="font-medium">pi_3NpS...</TableCell>
                    <TableCell>#IMP-3092</TableCell>
                    <TableCell className="flex items-center gap-2"><CreditCard className="h-4 w-4" /> Apple Pay</TableCell>
                    <TableCell>
                      <Badge variant="outline" className="bg-emerald-500/10 text-emerald-500 border-emerald-500/20">Captured</Badge>
                    </TableCell>
                    <TableCell className="text-right">$142.00</TableCell>
                    <TableCell className="text-right">
                      <Button variant="ghost" size="sm">Refund</Button>
                    </TableCell>
                  </TableRow>
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Promotions Tab */}
        <TabsContent value="promotions" className="space-y-4">
          <div className="grid md:grid-cols-2 gap-4">
            <Card>
              <CardHeader>
                <CardTitle>Launch Promotion</CardTitle>
                <CardDescription>
                  Create a new time-sensitive discount code or banner for the storefront.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="promo-code">Promo Code</Label>
                  <Input id="promo-code" placeholder="e.g. SUMMER20" />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="discount">Discount Percentage (%)</Label>
                  <Input id="discount" type="number" placeholder="20" />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="banner-text">Top Banner Text (Optional)</Label>
                  <Input id="banner-text" placeholder="Use SUMMER20 for 20% off all supplements!" />
                </div>
                <Button className="w-full">Launch Campaign</Button>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Active Campaigns</CardTitle>
                <CardDescription>
                  Currently running promos on the storefront.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  <div className="flex items-center justify-between border border-border p-4 rounded-lg">
                    <div>
                      <div className="flex items-center gap-2">
                        <h4 className="font-bold">WELCOME10</h4>
                        <Badge variant="secondary">10% OFF</Badge>
                      </div>
                      <p className="text-sm text-muted-foreground mt-1">Evergreen new customer promo.</p>
                    </div>
                    <Button variant="ghost" size="sm" className="text-red-500 hover:text-red-600 hover:bg-red-500/10">End</Button>
                  </div>
                  
                  <div className="flex items-center justify-between border border-border p-4 rounded-lg bg-primary/5">
                    <div>
                      <div className="flex items-center gap-2">
                        <h4 className="font-bold">VIPEARLY</h4>
                        <Badge className="bg-primary hover:bg-primary/90 text-primary-foreground">25% OFF</Badge>
                      </div>
                      <p className="text-sm text-muted-foreground mt-1">Countdown active. Ends in 24h.</p>
                    </div>
                    <Button variant="ghost" size="sm">Edit</Button>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>
        </TabsContent>
      </Tabs>
    </div>
  )
}
