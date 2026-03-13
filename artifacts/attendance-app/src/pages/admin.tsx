import { useState, useEffect } from "react";
import { format } from "date-fns";
import Papa from "papaparse";
import * as z from "zod";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Download, Users, Settings as SettingsIcon, LayoutDashboard, Edit2, Moon, Sun, UserCheck, IndianRupee, Calendar } from "lucide-react";
import { useRoute } from "wouter";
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
import { Switch } from "@/components/ui/switch";

const settingsSchema = z.object({
  defaultDailyRate: z.coerce.number().min(0),
  officeLatitude: z.coerce.number(),
  officeLongitude: z.coerce.number(),
  geofenceRadiusMeters: z.coerce.number().min(10),
});

function getInitials(name: string) {
  return name.split(" ").map(n => n[0]).join("").toUpperCase().slice(0, 2);
}

function avatarColor(name: string) {
  const colors = [
    "bg-blue-500", "bg-purple-500", "bg-green-500", "bg-orange-500",
    "bg-pink-500", "bg-teal-500", "bg-red-500", "bg-indigo-500"
  ];
  const idx = name.charCodeAt(0) % colors.length;
  return colors[idx];
}

export default function Admin() {
  const currentDate = new Date();
  const [selectedMonth, setSelectedMonth] = useState(currentDate.getMonth() + 1);
  const [selectedYear, setSelectedYear] = useState(currentDate.getFullYear());

  const [, tabParams] = useRoute("/admin/:tab");
  const urlTab = tabParams?.tab;
  const defaultTab = urlTab === "employees" ? "employees" : urlTab === "settings" ? "settings" : "attendance";

  const { data: checkinsData, isLoading: isLoadingCheckins } = useGetAllCheckins({ month: selectedMonth, year: selectedYear });
  const { data: users, isLoading: isLoadingUsers } = useGetAllUsers();
  const { data: settings } = useGetSettings();

  const { updateSettings, updateUser } = useAppMutations();
  const { toast } = useToast();

  const [editingUser, setEditingUser] = useState<any>(null);
  const [editRate, setEditRate] = useState("");

  const [darkMode, setDarkMode] = useState(() => {
    return localStorage.getItem("darkMode") === "true" || document.documentElement.classList.contains("dark");
  });

  useEffect(() => {
    if (darkMode) {
      document.documentElement.classList.add("dark");
      localStorage.setItem("darkMode", "true");
    } else {
      document.documentElement.classList.remove("dark");
      localStorage.setItem("darkMode", "false");
    }
  }, [darkMode]);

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

  const checkinsByUser = (userId: number) =>
    checkinsData?.checkins.filter(c => c.userId === userId) || [];

  return (
    <AppLayout>
      <div className="space-y-6 animate-in fade-in duration-500">
        <div>
          <h1 className="text-3xl font-display font-bold">Admin Console</h1>
          <p className="text-muted-foreground">Manage attendance, employees, and office settings.</p>
        </div>

        <Tabs defaultValue={defaultTab} className="space-y-6">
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
                              <div className="flex items-center gap-3">
                                <div className={`w-8 h-8 rounded-full flex items-center justify-center text-white text-xs font-bold ${avatarColor(c.userName)}`}>
                                  {getInitials(c.userName)}
                                </div>
                                <div>
                                  <div className="font-medium text-foreground">{c.userName}</div>
                                  <div className="text-xs text-muted-foreground">{c.userEmail}</div>
                                </div>
                              </div>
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

          <TabsContent value="employees" className="outline-none space-y-6">
            {/* Summary bar */}
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div>
                <h2 className="text-xl font-display font-bold">Team Directory</h2>
                <p className="text-muted-foreground text-sm">Manage your team members and their daily rates.</p>
              </div>
              <div className="flex items-center gap-3">
                <Select value={selectedMonth.toString()} onValueChange={(v) => setSelectedMonth(parseInt(v))}>
                  <SelectTrigger className="w-[130px] bg-card"><SelectValue /></SelectTrigger>
                  <SelectContent>{months.map(m => <SelectItem key={m} value={m.toString()}>{format(new Date(2000, m - 1), 'MMMM')}</SelectItem>)}</SelectContent>
                </Select>
                <Select value={selectedYear.toString()} onValueChange={(v) => setSelectedYear(parseInt(v))}>
                  <SelectTrigger className="w-[100px] bg-card"><SelectValue /></SelectTrigger>
                  <SelectContent>{years.map(y => <SelectItem key={y} value={y.toString()}>{y}</SelectItem>)}</SelectContent>
                </Select>
              </div>
            </div>

            {/* Employee Cards */}
            {isLoadingUsers ? (
              <div className="text-center py-12 text-muted-foreground">Loading employees...</div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                {users?.map(u => {
                  const userCheckins = checkinsByUser(u.id);
                  const officeDays = userCheckins.filter(c => c.locationType === 'office').length;
                  const fieldDays = userCheckins.filter(c => c.locationType === 'field').length;
                  const totalDays = userCheckins.length;
                  const estimatedSalary = totalDays * (u.dailyRate || settings?.defaultDailyRate || 0);

                  return (
                    <Card key={u.id} className="shadow-sm border-border hover:shadow-md transition-shadow">
                      <CardHeader className="pb-3">
                        <div className="flex items-start justify-between">
                          <div className="flex items-center gap-3">
                            <div className={`w-12 h-12 rounded-full flex items-center justify-center text-white text-lg font-bold ${avatarColor(u.name)}`}>
                              {getInitials(u.name)}
                            </div>
                            <div>
                              <CardTitle className="text-base">{u.name}</CardTitle>
                              <CardDescription className="text-xs">{u.email}</CardDescription>
                            </div>
                          </div>
                          <Badge variant="outline" className="capitalize text-xs">{u.role}</Badge>
                        </div>
                      </CardHeader>
                      <CardContent className="space-y-4">
                        <div className="grid grid-cols-3 gap-2 text-center">
                          <div className="bg-muted/50 rounded-lg p-2">
                            <div className="flex items-center justify-center gap-1 text-xs text-muted-foreground mb-1">
                              <Calendar className="w-3 h-3" /> Total
                            </div>
                            <p className="font-bold text-lg text-foreground">{totalDays}</p>
                          </div>
                          <div className="bg-green-50 dark:bg-green-950/30 rounded-lg p-2">
                            <div className="text-xs text-green-700 dark:text-green-400 mb-1">Office</div>
                            <p className="font-bold text-lg text-green-700 dark:text-green-400">{officeDays}</p>
                          </div>
                          <div className="bg-orange-50 dark:bg-orange-950/30 rounded-lg p-2">
                            <div className="text-xs text-orange-700 dark:text-orange-400 mb-1">Field</div>
                            <p className="font-bold text-lg text-orange-600 dark:text-orange-400">{fieldDays}</p>
                          </div>
                        </div>

                        <div className="flex items-center justify-between p-3 bg-primary/5 rounded-lg border border-primary/10">
                          <div className="flex items-center gap-2">
                            <IndianRupee className="w-4 h-4 text-primary" />
                            <span className="text-sm font-medium text-foreground">Est. Salary</span>
                          </div>
                          <span className="font-bold text-primary font-mono">₹{estimatedSalary.toLocaleString('en-IN')}</span>
                        </div>

                        <div className="flex items-center justify-between">
                          <div className="text-sm text-muted-foreground">
                            Daily Rate: <span className="font-semibold text-foreground font-mono">₹{u.dailyRate || settings?.defaultDailyRate || 0}</span>
                          </div>
                          <Button variant="outline" size="sm" onClick={() => { setEditingUser(u); setEditRate((u.dailyRate || settings?.defaultDailyRate || 0).toString()); }}>
                            <Edit2 className="w-3 h-3 mr-1.5" /> Edit Rate
                          </Button>
                        </div>
                      </CardContent>
                    </Card>
                  );
                })}
              </div>
            )}

            {/* Attendance summary table */}
            <Card className="shadow-sm border-border">
              <CardHeader>
                <CardTitle>Attendance Overview</CardTitle>
                <CardDescription>Quick summary table for {format(new Date(selectedYear, selectedMonth - 1), 'MMMM yyyy')}.</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="rounded-md border">
                  <Table>
                    <TableHeader className="bg-muted/50">
                      <TableRow>
                        <TableHead>Name</TableHead>
                        <TableHead>Role</TableHead>
                        <TableHead className="text-center">Total Days</TableHead>
                        <TableHead className="text-center">Office</TableHead>
                        <TableHead className="text-center">Field</TableHead>
                        <TableHead>Daily Rate</TableHead>
                        <TableHead>Est. Salary</TableHead>
                        <TableHead className="text-right">Actions</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {isLoadingUsers ? (
                        <TableRow><TableCell colSpan={8} className="text-center py-8">Loading...</TableCell></TableRow>
                      ) : users?.map(u => {
                        const userCheckins = checkinsByUser(u.id);
                        const officeDays = userCheckins.filter(c => c.locationType === 'office').length;
                        const fieldDays = userCheckins.filter(c => c.locationType === 'field').length;
                        const totalDays = userCheckins.length;
                        const estimatedSalary = totalDays * (u.dailyRate || settings?.defaultDailyRate || 0);
                        return (
                          <TableRow key={u.id}>
                            <TableCell>
                              <div className="flex items-center gap-2">
                                <div className={`w-8 h-8 rounded-full flex items-center justify-center text-white text-xs font-bold ${avatarColor(u.name)}`}>
                                  {getInitials(u.name)}
                                </div>
                                <div>
                                  <div className="font-medium text-foreground">{u.name}</div>
                                  <div className="text-xs text-muted-foreground">{u.email}</div>
                                </div>
                              </div>
                            </TableCell>
                            <TableCell><Badge variant="outline" className="capitalize">{u.role}</Badge></TableCell>
                            <TableCell className="text-center font-semibold">{totalDays}</TableCell>
                            <TableCell className="text-center text-green-600 font-semibold">{officeDays}</TableCell>
                            <TableCell className="text-center text-orange-500 font-semibold">{fieldDays}</TableCell>
                            <TableCell className="font-mono">₹{u.dailyRate || settings?.defaultDailyRate || 0}</TableCell>
                            <TableCell className="font-mono font-semibold text-primary">₹{estimatedSalary.toLocaleString('en-IN')}</TableCell>
                            <TableCell className="text-right">
                              <Button variant="ghost" size="sm" onClick={() => { setEditingUser(u); setEditRate((u.dailyRate || settings?.defaultDailyRate || 0).toString()); }}>
                                <Edit2 className="w-4 h-4 mr-2" /> Edit Rate
                              </Button>
                            </TableCell>
                          </TableRow>
                        );
                      })}
                    </TableBody>
                  </Table>
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="settings" className="outline-none">
            <div className="max-w-2xl space-y-6">
              {/* Dark Mode Card */}
              <Card className="shadow-sm border-border">
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    {darkMode ? <Moon className="w-5 h-5" /> : <Sun className="w-5 h-5" />}
                    Appearance
                  </CardTitle>
                  <CardDescription>Customize the look and feel of the application.</CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="flex items-center justify-between p-4 bg-muted/50 rounded-xl border">
                    <div className="flex items-center gap-3">
                      {darkMode ? <Moon className="w-5 h-5 text-primary" /> : <Sun className="w-5 h-5 text-yellow-500" />}
                      <div>
                        <p className="font-medium text-foreground">Dark Mode</p>
                        <p className="text-sm text-muted-foreground">{darkMode ? "Currently using dark theme" : "Currently using light theme"}</p>
                      </div>
                    </div>
                    <Switch
                      checked={darkMode}
                      onCheckedChange={setDarkMode}
                      className="data-[state=checked]:bg-primary"
                    />
                  </div>
                </CardContent>
              </Card>

              {/* Office Settings Card */}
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
                        <Label>Default Daily Rate (₹)</Label>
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
              <Label>Daily Rate (₹)</Label>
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
