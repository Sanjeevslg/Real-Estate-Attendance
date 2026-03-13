import { useState, useEffect } from "react";
import { format } from "date-fns";
import { motion } from "framer-motion";
import { MapPin, AlertCircle, Building2, Map, CheckCircle2, Clock, MapPinned } from "lucide-react";
import { useAuth } from "@/hooks/use-auth";
import { useAppMutations } from "@/hooks/use-app-queries";
import { useGetMyCheckins, useGetSettings } from "@workspace/api-client-react";
import { getDistanceInMeters } from "@/lib/utils";
import { AppLayout } from "@/components/layout";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

export default function Dashboard() {
  const { user } = useAuth();
  const { toast } = useToast();
  const { createCheckin } = useAppMutations();
  const { data: settings } = useGetSettings();

  const currentDate = new Date();
  const [selectedMonth, setSelectedMonth] = useState(currentDate.getMonth() + 1);
  const [selectedYear, setSelectedYear] = useState(currentDate.getFullYear());

  const { data: checkinData, isLoading: isLoadingCheckins } = useGetMyCheckins({
    month: selectedMonth,
    year: selectedYear
  });

  const [coords, setCoords] = useState<{lat: number, lng: number} | null>(null);
  const [locating, setLocating] = useState(false);
  const [locationError, setLocationError] = useState("");
  const [reason, setReason] = useState("");

  const fetchLocation = () => {
    setLocating(true);
    setLocationError("");
    if (!navigator.geolocation) {
      setLocationError("Geolocation is not supported by your browser");
      setLocating(false);
      return;
    }

    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setCoords({ lat: pos.coords.latitude, lng: pos.coords.longitude });
        setLocating(false);
      },
      (err) => {
        setLocationError("Failed to get location. Please allow location permissions.");
        setLocating(false);
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 }
    );
  };

  useEffect(() => {
    fetchLocation();
  }, []);

  const isConfigured = settings && settings.officeLatitude && settings.officeLongitude;
  
  const distance = coords && isConfigured 
    ? getDistanceInMeters(coords.lat, coords.lng, settings.officeLatitude, settings.officeLongitude)
    : null;

  const isOffice = distance !== null && distance <= (settings?.geofenceRadiusMeters || 50);
  const isField = distance !== null && !isOffice;

  const handleCheckin = () => {
    if (!coords) {
      toast({ variant: "destructive", title: "Wait", description: "Still locating you..." });
      return;
    }
    if (isField && !reason.trim()) {
      toast({ variant: "destructive", title: "Reason Required", description: "You are outside the office. Please provide a reason." });
      return;
    }

    createCheckin.mutate(
      { data: { latitude: coords.lat, longitude: coords.lng, reason: isField ? reason : undefined } },
      {
        onSuccess: () => {
          toast({ title: "Success", description: "Checked in successfully!" });
          setReason("");
        },
        onError: (err) => {
          toast({ variant: "destructive", title: "Error", description: err.error || "Failed to check in" });
        }
      }
    );
  };

  const months = Array.from({length: 12}, (_, i) => i + 1);
  const years = [currentDate.getFullYear(), currentDate.getFullYear() - 1];

  return (
    <AppLayout>
      <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
        
        {/* Check-In Section */}
        <section className="grid grid-cols-1 md:grid-cols-12 gap-6">
          <Card className="md:col-span-8 shadow-md border-border/50 bg-gradient-to-br from-card to-card/50">
            <CardHeader>
              <CardTitle className="text-2xl font-display">Smart Check-In</CardTitle>
              <CardDescription>Your location is verified automatically against office coordinates.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              
              {!isConfigured && (
                <Alert variant="destructive">
                  <AlertCircle className="h-4 w-4" />
                  <AlertTitle>Not Configured</AlertTitle>
                  <AlertDescription>
                    Office coordinates are not set. Please contact your admin.
                  </AlertDescription>
                </Alert>
              )}

              {locationError && (
                <Alert variant="destructive">
                  <AlertCircle className="h-4 w-4" />
                  <AlertTitle>Location Error</AlertTitle>
                  <AlertDescription className="flex flex-col gap-2">
                    {locationError}
                    <Button variant="outline" size="sm" className="w-fit" onClick={fetchLocation}>
                      Try Again
                    </Button>
                  </AlertDescription>
                </Alert>
              )}

              {coords && !locationError && isConfigured && (
                <motion.div initial={{opacity: 0}} animate={{opacity: 1}} className="flex items-center gap-4 p-4 rounded-xl bg-muted/50 border">
                  <div className={`p-3 rounded-full ${isOffice ? 'bg-green-100 text-green-700' : 'bg-orange-100 text-orange-700'}`}>
                    {isOffice ? <Building2 className="h-6 w-6" /> : <Map className="h-6 w-6" />}
                  </div>
                  <div>
                    <h3 className="font-semibold text-lg flex items-center gap-2">
                      Status: 
                      <span className={isOffice ? "text-green-700" : "text-orange-700"}>
                        {isOffice ? "In Office" : "Field / Outside"}
                      </span>
                    </h3>
                    <p className="text-sm text-muted-foreground">
                      {isOffice 
                        ? `You are within the ${settings?.geofenceRadiusMeters}m geofence.` 
                        : `You are ${Math.round(distance!)}m away from the office.`}
                    </p>
                  </div>
                </motion.div>
              )}

              {isField && (
                <motion.div initial={{opacity: 0, height: 0}} animate={{opacity: 1, height: 'auto'}} className="space-y-2">
                  <label className="text-sm font-medium">Reason for outside check-in <span className="text-destructive">*</span></label>
                  <Textarea 
                    placeholder="E.g., Showing a property to a client at 123 Main St..."
                    value={reason}
                    onChange={(e) => setReason(e.target.value)}
                    className="min-h-[100px] resize-none"
                  />
                </motion.div>
              )}

              <Button
                size="lg"
                className={`w-full h-20 text-xl font-bold rounded-2xl shadow-xl transition-all ${
                  isOffice 
                    ? "bg-green-600 hover:bg-green-700 shadow-green-600/20" 
                    : isField 
                      ? "bg-orange-500 hover:bg-orange-600 shadow-orange-500/20"
                      : ""
                }`}
                disabled={locating || !coords || !isConfigured || createCheckin.isPending}
                onClick={handleCheckin}
              >
                {locating ? "Locating..." : createCheckin.isPending ? "Checking in..." : "CHECK IN NOW"}
              </Button>
            </CardContent>
          </Card>

          <div className="md:col-span-4 space-y-6 flex flex-col justify-center">
            <div className="bg-primary/5 rounded-2xl p-6 border border-primary/10 text-center space-y-2">
              <Clock className="w-10 h-10 text-primary mx-auto opacity-80" />
              <h3 className="font-display font-semibold text-xl">Current Time</h3>
              <p className="text-muted-foreground">Server time is strictly used for all check-ins to ensure accuracy.</p>
            </div>
            
            {coords && (
              <div className="bg-card rounded-2xl p-6 border shadow-sm flex items-start gap-4">
                <MapPinned className="w-8 h-8 text-muted-foreground mt-1" />
                <div>
                  <h4 className="font-semibold text-sm text-muted-foreground uppercase tracking-wider">Your Coords</h4>
                  <p className="font-mono text-sm mt-1">{coords.lat.toFixed(5)}, {coords.lng.toFixed(5)}</p>
                  <Button variant="link" size="sm" className="h-auto p-0 mt-1" onClick={fetchLocation}>Refresh GPS</Button>
                </div>
              </div>
            )}
          </div>
        </section>

        {/* Summary Cards */}
        <section>
          <div className="flex justify-between items-center mb-6">
            <h2 className="text-2xl font-display font-bold">Your Attendance</h2>
            <div className="flex items-center gap-2">
              <Select value={selectedMonth.toString()} onValueChange={(v) => setSelectedMonth(parseInt(v))}>
                <SelectTrigger className="w-[120px] bg-card">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {months.map(m => (
                    <SelectItem key={m} value={m.toString()}>{format(new Date(2000, m - 1), 'MMMM')}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Select value={selectedYear.toString()} onValueChange={(v) => setSelectedYear(parseInt(v))}>
                <SelectTrigger className="w-[100px] bg-card">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {years.map(y => (
                    <SelectItem key={y} value={y.toString()}>{y}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
            <Card className="shadow-sm">
              <CardHeader className="pb-2">
                <CardDescription>Total Days</CardDescription>
                <CardTitle className="text-3xl text-primary">{checkinData?.summary.totalDays || 0}</CardTitle>
              </CardHeader>
            </Card>
            <Card className="shadow-sm">
              <CardHeader className="pb-2">
                <CardDescription>Office Days</CardDescription>
                <CardTitle className="text-3xl text-green-600">{checkinData?.summary.officeDays || 0}</CardTitle>
              </CardHeader>
            </Card>
            <Card className="shadow-sm">
              <CardHeader className="pb-2">
                <CardDescription>Field Days</CardDescription>
                <CardTitle className="text-3xl text-orange-500">{checkinData?.summary.fieldDays || 0}</CardTitle>
              </CardHeader>
            </Card>
            <Card className="shadow-sm bg-primary/5 border-primary/20">
              <CardHeader className="pb-2">
                <CardDescription className="text-primary/80">Est. Salary</CardDescription>
                <CardTitle className="text-3xl text-primary font-mono">₹{(checkinData?.summary.estimatedSalary || 0).toLocaleString('en-IN')}</CardTitle>
              </CardHeader>
            </Card>
          </div>

          <Card className="shadow-sm overflow-hidden">
            <Table>
              <TableHeader className="bg-muted/50">
                <TableRow>
                  <TableHead>Date & Time</TableHead>
                  <TableHead>Location Type</TableHead>
                  <TableHead>Coordinates</TableHead>
                  <TableHead>Notes / Reason</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {isLoadingCheckins ? (
                  <TableRow>
                    <TableCell colSpan={4} className="text-center py-8 text-muted-foreground">Loading...</TableCell>
                  </TableRow>
                ) : !checkinData?.checkins.length ? (
                  <TableRow>
                    <TableCell colSpan={4} className="text-center py-12">
                      <CheckCircle2 className="w-12 h-12 text-muted/50 mx-auto mb-3" />
                      <p className="text-muted-foreground text-lg">No check-ins found for this month.</p>
                    </TableCell>
                  </TableRow>
                ) : (
                  checkinData.checkins.map(c => (
                    <TableRow key={c.id}>
                      <TableCell className="font-medium whitespace-nowrap">
                        {format(new Date(c.checkinTime), 'MMM d, yyyy h:mm a')}
                      </TableCell>
                      <TableCell>
                        <Badge variant={c.locationType === 'office' ? 'default' : 'secondary'} 
                               className={c.locationType === 'office' ? 'bg-green-100 text-green-800 hover:bg-green-100' : 'bg-orange-100 text-orange-800 hover:bg-orange-100'}>
                          {c.locationType === 'office' ? 'Office' : 'Field'}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-xs font-mono text-muted-foreground">
                        {c.latitude.toFixed(4)}, {c.longitude.toFixed(4)}
                      </TableCell>
                      <TableCell className="max-w-[300px] truncate" title={c.reason || ""}>
                        {c.reason || <span className="text-muted-foreground italic">None</span>}
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </Card>
        </section>
      </div>
    </AppLayout>
  );
}
