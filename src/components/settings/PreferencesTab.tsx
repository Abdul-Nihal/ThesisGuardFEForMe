import { useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";
import { Bell, SlidersHorizontal, Palette } from "lucide-react";

const PreferencesTab = () => {
  const [scanNotif, setScanNotif] = useState(true);
  const [weeklyNotif, setWeeklyNotif] = useState(false);
  const [productNotif, setProductNotif] = useState(true);
  const [detailedAnalysis, setDetailedAnalysis] = useState(false);
  const [autoDownload, setAutoDownload] = useState(false);
  const [theme, setTheme] = useState("system");

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <div className="flex items-center gap-2">
            <Bell className="h-5 w-5 text-muted-foreground" />
            <CardTitle className="text-lg">Email Notifications</CardTitle>
          </div>
          <CardDescription>Choose what emails you'd like to receive</CardDescription>
        </CardHeader>
        <CardContent className="space-y-5">
          <div className="flex items-center justify-between">
            <div>
              <Label className="text-sm font-medium">Scan completion notifications</Label>
              <p className="text-xs text-muted-foreground mt-0.5">
                Get notified when your scan results are ready
              </p>
            </div>
            <Switch checked={scanNotif} onCheckedChange={setScanNotif} />
          </div>
          <Separator />
          <div className="flex items-center justify-between">
            <div>
              <Label className="text-sm font-medium">Weekly summary emails</Label>
              <p className="text-xs text-muted-foreground mt-0.5">
                Receive a weekly overview of your scanning activity
              </p>
            </div>
            <Switch checked={weeklyNotif} onCheckedChange={setWeeklyNotif} />
          </div>
          <Separator />
          <div className="flex items-center justify-between">
            <div>
              <Label className="text-sm font-medium">Product updates and tips</Label>
              <p className="text-xs text-muted-foreground mt-0.5">
                Stay up to date with new features and scanning tips
              </p>
            </div>
            <Switch checked={productNotif} onCheckedChange={setProductNotif} />
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <div className="flex items-center gap-2">
            <SlidersHorizontal className="h-5 w-5 text-muted-foreground" />
            <CardTitle className="text-lg">Default Scan Settings</CardTitle>
          </div>
          <CardDescription>Configure defaults for new scans</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-center gap-3">
            <Checkbox
              id="detailed"
              checked={detailedAnalysis}
              onCheckedChange={(v) => setDetailedAnalysis(!!v)}
            />
            <div>
              <Label htmlFor="detailed" className="text-sm font-medium cursor-pointer">
                Always show detailed sentence analysis
              </Label>
              <p className="text-xs text-muted-foreground">
                Automatically expand sentence-level scores in results
              </p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <Checkbox
              id="autoDownload"
              checked={autoDownload}
              onCheckedChange={(v) => setAutoDownload(!!v)}
            />
            <div>
              <Label htmlFor="autoDownload" className="text-sm font-medium cursor-pointer">
                Auto-download report after scan
              </Label>
              <p className="text-xs text-muted-foreground">
                Automatically download the PDF report when scan completes
              </p>
            </div>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <div className="flex items-center gap-2">
            <Palette className="h-5 w-5 text-muted-foreground" />
            <CardTitle className="text-lg">Display</CardTitle>
          </div>
          <CardDescription>Customize how the app looks</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <Label>Theme</Label>
            <Select value={theme} onValueChange={setTheme}>
              <SelectTrigger className="w-48">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="light">Light</SelectItem>
                <SelectItem value="dark">Dark</SelectItem>
                <SelectItem value="system">System</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <Label>Language</Label>
            <Select value="en" disabled>
              <SelectTrigger className="w-48 opacity-60">
                <SelectValue placeholder="English" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="en">English</SelectItem>
              </SelectContent>
            </Select>
            <p className="text-xs text-muted-foreground">
              More languages coming soon
            </p>
          </div>
        </CardContent>
      </Card>
    </div>
  );
};

export default PreferencesTab;
