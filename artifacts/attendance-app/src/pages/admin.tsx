import { useState } from "react";
import { format } from "date-fns";
import Papa from "papaparse";
import * as z from "zod";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Download, Users, Settings as SettingsIcon, LayoutDashboard, Edit2 } from "lucide-react";
import { AppLayout } from "@/components/layout";
import { useGetAllCheckins, useGetAllUsers, useGetSettings } from "@workspace/api-client-react";
import { useAppMutations } from "@/hooks/use-app-queries";
import { useToast } from "@/hooks/use-toast";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";

const settingsSchema = z.object({
  defaultDailyRate: z.coerce.number().min(0),
  officeLatitude: z.coerce.number(),
  officeLongitude: z.coerce.number(),
  geofenceRadiusMeters: z.coerce.number().min(10),
});

export default function Admin() {
  const currentDate = new Date();
  const [selectedMonth, setSelectedMonth] = useState(currentDate.getMonth() + 1);
  const [selectedYear, setSelectedYear] = useState(currentDate.getFullYear());

  const { data: checkinsData, isLoading: isLoadingCheckins } = useGetAllCheckins({ month: selectedMonth, year: selectedYear });
  const { data: users, isLoading: isLoadingUsers } = useGetAllUsers();
  const { data: settings } = useGetSettings();
  
  const { updateSettings, updateUser } = useAppMutations();
  const { toast } = useToast();

  const [editingUser, setEditingUser] = useState<any>(null);
  const [editRate, setEditRate] = useState("");

  const months = Array.from({length: 12}, (_, i) => i + 1);
  const years = [currentDate.getFullYear(), currentDate.getFullYear() - 1, currentDate.getFullYear() - 2];

  const handleExportCSV = () => {
    if (!checkinsData?.checkins.length) {
      toast({ variant: "destructive", title: "No Data", description: "No check-ins to export for this period."});
      return;
    }

    const exportData = checkinsData.checkins.map(c => ({
      Name: c.userName,
      Email: c.userEmail,
      Date: format(new Date(c.checkinTime), 'yyyy-MM-dd'),
      Time: format(new Date(c.checkinTime), 'HH:mm:ss'),
      Type: c.locationType,
      Latitude: c.latitude,
      Longitude: c.longitude,
      Reason: c.reason || ""
    }));

    const csv = Papa.unparse(exportData);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.setAttribute("download", `attendance_${selectedYear}_${selectedMonth}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const settingsForm = useForm<z.infer<typeof settingsSchema>>({
    resolver: zodResolver(settingsSchema),
    values: {
      defaultDailyRate: settings?.defaultDailyRate || 0,
      officeLatitude: settings?.officeLatitude || 0,
      officeLongitude: settings?.officeLongitude || 0,
      geofenceRadiusMeters: settings?.geofenceRadiusMeters || 50,
    }
  });

  const onSettingsSubmit = (data: z.infer<typeof settingsSchema>) => {
    updateSettings.mutate({ data }, {
      onSuccess: () => toast({ title: "Settings Saved", description: "Global settings updated successfully." }),
      onError: (err) => toast({ variant: "destructive", title: "Error", description: err.error })
    });
  };

  const onUpdateUser = () => {
    if (!editingUser) return;
    updateUser.mutate({
      userId: editingUser.id,
      data: { dailyRate: Number(editRate) }
    }, {
      onSuccess: () => {
        toast({ title: "User Updated", description: "Daily rate updated." });
        setEditingUser(null);
      },
      onError: (err) => toast({ variant: "destructive", title: "Error", description: err.error })
    });
  };

  return (
    <AppLayout>
      <div className="space-y-6 animate-in fade-in duration-500">
        <div>
          <h1 className="text-3xl font-display font-bold">Admin Console</h1>
          <p className="text-muted-foreground">Manage attendance, employees, and office settings.</p>
        </div>

        <Tabs defaultValue="attendance" className="space-y-6">
          <TabsList className="bg-card border h-14 w-full md:w-auto p-1 rounded-xl">
            <TabsTrigger value="attendance" className="rounded-lg data-[state=active]:bg-primary/10 data-[state=active]:text-primary text-base px-6">
              <LayoutDashboard className="w-4 h-4 mr-2" /> All Attendance
            </TabsTrigger>
            <TabsTrigger value="employees" className="rounded-lg data-[state=active]:bg-primary/10 data-[state=active]:text-primary text-base px-6">
              <Users className="w-4 h-4 mr-2" /> Employees
            </TabsTrigger>
            <TabsTrigger value="settings" className="rounded-lg data-[state=active]:bg-primary/10 data-[state=active]:text-primary text-base px-6">
              <SettingsIcon className="w-4 h-4 mr-2" /> Settings
            </TabsTrigger>
          </TabsList>

          <TabsContent value="attendance" className="space-y-4 outline-none">
            <Card className="shadow-sm border-border">
              <CardHeader className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4">
                <div>
                  <CardTitle>Global Attendance Log</CardTitle>
                  <CardDescription>View and export all team check-ins.</CardDescription>
                </div>
                <div className="flex items-center gap-3">
                  <Select value={selectedMonth.toString()} onValueChange={(v) => setSelectedMonth(parseInt(v))}>
                    <SelectTrigger className="w-[130px] bg-background"><SelectValue /></SelectTrigger>
                    <SelectContent>{months.map(m => <SelectItem key={m} value={m.toString()}>{format(new Date(2000, m - 1), 'MMMM')}</SelectItem>)}</SelectContent>
                  </Select>
                  <Select value={selectedYear.toString()} onValueChange={(v) => setSelectedYear(parseInt(v))}>
                    <SelectTrigger className="w-[100px] bg-background"><SelectValue /></SelectTrigger>
                    <SelectContent>{years.map(y => <SelectItem key={y} value={y.toString()}>{y}</SelectItem>)}</SelectContent>
                  </Select>
                  <Button variant="outline" className="gap-2" onClick={handleExportCSV}>
                    <Download className="w-4 h-4" /> Export CSV
                  </Button>
                </div>
              </CardHeader>
              <CardContent>
                <div className="rounded-md border">
                  <Table>
                    <TableHeader className="bg-muted/50">
                      <TableRow>
                        <TableHead>Employee</TableHead>
                        <TableHead>Date & Time</TableHead>
                        <TableHead>Location Type</TableHead>
                        <TableHead>Reason</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {isLoadingCheckins ? (
                        <TableRow><TableCell colSpan={4} className="text-center py-8">Loading...</TableCell></TableRow>
                      ) : !checkinsData?.checkins.length ? (
                        <TableRow><TableCell colSpan={4} className="text-center py-8 text-muted-foreground">No records found.</TableCell></TableRow>
                      ) : (
                        checkinsData.checkins.map(c => (
                          <TableRow key={c.id}>
                            <TableCell>
                              <div className="font-medium text-foreground">{c.userName}</div>
                              <div className="text-xs text-muted-foreground">{c.userEmail}</div>
                            </TableCell>
                            <TableCell className="whitespace-nowrap">
                              {format(new Date(c.checkinTime), 'MMM d, yyyy h:mm a')}
                            </TableCell>
                            <TableCell>
                              <Badge variant={c.locationType === 'office' ? 'default' : 'secondary'} className={c.locationType === 'office' ? 'bg-green-100 text-green-800' : 'bg-orange-100 text-orange-800'}>
                                {c.locationType === 'office' ? 'Office' : 'Field'}
                              </Badge>
                            </TableCell>
                            <TableCell className="max-w-[250px] truncate text-sm" title={c.reason || ""}>
                              {c.reason || "-"}
                            </TableCell>
                          </TableRow>
                        ))
                      )}
                    </TableBody>
                  </Table>
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="employees" className="outline-none">
            <Card className="shadow-sm border-border">
              <CardHeader>
                <CardTitle>Team Directory</CardTitle>
                <CardDescription>Manage your team members and their daily rates.</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="rounded-md border">
                  <Table>
                    <TableHeader className="bg-muted/50">
                      <TableRow>
                        <TableHead>Name</TableHead>
                        <TableHead>Email</TableHead>
                        <TableHead>Role</TableHead>
                        <TableHead>Daily Rate</TableHead>
                        <TableHead className="text-right">Actions</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {isLoadingUsers ? (
                        <TableRow><TableCell colSpan={5} className="text-center py-8">Loading...</TableCell></TableRow>
                      ) : users?.map(u => (
                        <TableRow key={u.id}>
                          <TableCell className="font-medium">{u.name}</TableCell>
                          <TableCell>{u.email}</TableCell>
                          <TableCell><Badge variant="outline" className="capitalize">{u.role}</Badge></TableCell>
                          <TableCell className="font-mono">${u.dailyRate}</TableCell>
                          <TableCell className="text-right">
                            <Button variant="ghost" size="sm" onClick={() => { setEditingUser(u); setEditRate(u.dailyRate.toString()); }}>
                              <Edit2 className="w-4 h-4 mr-2" /> Edit Rate
                            </Button>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="settings" className="outline-none">
            <div className="max-w-2xl">
              <Card className="shadow-sm border-border">
                <CardHeader>
                  <CardTitle>Office Settings</CardTitle>
                  <CardDescription>Configure the office coordinates for geofencing and global defaults.</CardDescription>
                </CardHeader>
                <CardContent>
                  <form onSubmit={settingsForm.handleSubmit(onSettingsSubmit)} className="space-y-6">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                      <div className="space-y-2">
                        <Label>Office Latitude</Label>
                        <Input type="number" step="any" {...settingsForm.register("officeLatitude")} className="bg-background" />
                      </div>
                      <div className="space-y-2">
                        <Label>Office Longitude</Label>
                        <Input type="number" step="any" {...settingsForm.register("officeLongitude")} className="bg-background" />
                      </div>
                      <div className="space-y-2">
                        <Label>Geofence Radius (meters)</Label>
                        <Input type="number" {...settingsForm.register("geofenceRadiusMeters")} className="bg-background" />
                      </div>
                      <div className="space-y-2">
                        <Label>Default Daily Rate ($)</Label>
                        <Input type="number" step="0.01" {...settingsForm.register("defaultDailyRate")} className="bg-background" />
                      </div>
                    </div>
                    <Button type="submit" disabled={updateSettings.isPending} className="w-full md:w-auto px-8">
                      {updateSettings.isPending ? "Saving..." : "Save Settings"}
                    </Button>
                  </form>
                </CardContent>
              </Card>
            </div>
          </TabsContent>
        </Tabs>
      </div>

      <Dialog open={!!editingUser} onOpenChange={(open) => !open && setEditingUser(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Edit Employee Rate</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label>Employee Name</Label>
              <Input value={editingUser?.name || ""} disabled className="bg-muted" />
            </div>
            <div className="space-y-2">
              <Label>Daily Rate ($)</Label>
              <Input type="number" step="0.01" value={editRate} onChange={(e) => setEditRate(e.target.value)} />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditingUser(null)}>Cancel</Button>
            <Button onClick={onUpdateUser} disabled={updateUser.isPending}>Save</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </AppLayout>
  );
}
