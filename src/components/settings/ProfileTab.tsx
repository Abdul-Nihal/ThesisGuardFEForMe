import { useState, useEffect } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { scanApi } from "@/integrations/scanApi/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Camera, Loader2 } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

const COLLEGE_DEPARTMENTS: Record<string, string[]> = {
  "College of Business and Economics": [
    "Department of Statistics & Business Analytics",
    "Department of Accounting",
    "Department of Economics and Finance",
    "Department of Management",
    "Department of Marketing and Entrepreneurship",
  ],
  "College of Information Technology": [
    "Department of Computer and Network Eng.",
    "Department of Information Systems and Security",
    "Department of Computer Science and Software Eng.",
  ],
  "College of Engineering": [
    "Architectural Engineering Department",
    "Chemical and Petroleum Engineering Department",
    "Civil and Environmental Engineering Department",
    "Electrical and Communication Engineering Department",
    "Mechanical and Aerospace Engineering Department",
  ],
};

const COLLEGES = Object.keys(COLLEGE_DEPARTMENTS);

const ProfileTab = () => {
  const { user } = useAuth();
  const { toast } = useToast();
  const [saving, setSaving] = useState(false);
  const [fullName, setFullName] = useState(user?.user_metadata?.full_name || "");
  const [college, setCollege] = useState(user?.user_metadata?.college || "");
  const [department, setDepartment] = useState(user?.user_metadata?.department || "");
  const [studentId, setStudentId] = useState(user?.user_metadata?.student_id || "");

  useEffect(() => {
    if (!user) return;
    scanApi.getProfile().then((p) => {
      if (p) {
        setFullName(p.fullName ?? "");
        setCollege(p.college ?? "");
        setDepartment(p.department ?? "");
        setStudentId(p.studentId ?? "");
      }
    });
  }, [user?.id]);

  const departments = college ? COLLEGE_DEPARTMENTS[college] || [] : [];

  const handleCollegeChange = (value: string) => {
    setCollege(value);
    if (!COLLEGE_DEPARTMENTS[value]?.includes(department)) {
      setDepartment("");
    }
  };

  const initials = fullName
    .split(" ")
    .map((n: string) => n[0])
    .join("")
    .toUpperCase()
    .slice(0, 2) || "U";

  const handleSave = async () => {
    setSaving(true);
    try {
      await scanApi.updateProfile({ fullName, college, department, studentId });
      toast({ title: "Profile updated", description: "Your changes have been saved." });
    } catch {
      toast({ title: "Error", description: "Failed to update profile.", variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Profile Photo</CardTitle>
          <CardDescription>Your profile picture visible across the platform</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex items-center gap-5">
            <div className="relative group cursor-pointer">
              <Avatar className="h-20 w-20">
                <AvatarFallback className="bg-primary/10 text-primary text-xl font-bold">
                  {initials}
                </AvatarFallback>
              </Avatar>
              <div className="absolute inset-0 rounded-full bg-foreground/50 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                <Camera className="h-6 w-6 text-primary-foreground" />
              </div>
            </div>
            <div>
              <p className="text-sm font-medium text-foreground">Upload a photo</p>
              <p className="text-xs text-muted-foreground mt-1">JPG, PNG or GIF. Max 2MB.</p>
            </div>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Personal Information</CardTitle>
          <CardDescription>Update your personal details</CardDescription>
        </CardHeader>
        <CardContent className="space-y-5">
          <div className="space-y-2">
            <Label htmlFor="fullName">Full Name</Label>
            <Input
              id="fullName"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="Enter your full name"
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="email">Email Address</Label>
            <div className="flex items-center gap-3">
              <Input id="email" value={user?.email || ""} disabled className="opacity-60" />
              <Button variant="link" size="sm" className="shrink-0 text-xs">
                Change Email
              </Button>
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="college">College</Label>
            <Select value={college} onValueChange={handleCollegeChange}>
              <SelectTrigger>
                <SelectValue placeholder="Select your college" />
              </SelectTrigger>
              <SelectContent>
                {COLLEGES.map((c) => (
                  <SelectItem key={c} value={c}>{c}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {college && (
            <div className="space-y-2">
              <Label htmlFor="department">Department</Label>
              <Select value={department} onValueChange={setDepartment}>
                <SelectTrigger>
                  <SelectValue placeholder="Select your department" />
                </SelectTrigger>
                <SelectContent>
                  {departments.map((d) => (
                    <SelectItem key={d} value={d}>{d}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}

          <div className="space-y-2">
            <Label htmlFor="studentId">Student ID</Label>
            <Input
              id="studentId"
              value={studentId}
              onChange={(e) => setStudentId(e.target.value)}
              placeholder="Enter your student ID"
            />
          </div>

          <Button onClick={handleSave} disabled={saving} className="mt-2">
            {saving && <Loader2 className="h-4 w-4 animate-spin" />}
            Save Changes
          </Button>
        </CardContent>
      </Card>
    </div>
  );
};

export default ProfileTab;
