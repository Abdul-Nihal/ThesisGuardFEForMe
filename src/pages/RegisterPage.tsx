import { useState, useMemo } from "react";
import { Link } from "react-router-dom";
import { scanApi } from "@/integrations/scanApi/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import AuthLayout from "@/components/auth/AuthLayout";
import { CheckCircle2, Lock, Eye, EyeOff, User, Loader2, GraduationCap, Building2, Hash, Mail } from "lucide-react";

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

const getStrength = (pw: string): { score: number; label: string; color: string } => {
  let score = 0;
  if (pw.length >= 8) score++;
  if (pw.length >= 12) score++;
  if (/[A-Z]/.test(pw)) score++;
  if (/[0-9]/.test(pw)) score++;
  if (/[^A-Za-z0-9]/.test(pw)) score++;

  if (score <= 1) return { score: 1, label: "Weak", color: "bg-destructive" };
  if (score <= 2) return { score: 2, label: "Fair", color: "bg-warning" };
  if (score <= 3) return { score: 3, label: "Good", color: "bg-primary" };
  return { score: 4, label: "Strong", color: "bg-success" };
};

const RegisterPage = () => {
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [college, setCollege] = useState("");
  const [department, setDepartment] = useState("");
  const [studentId, setStudentId] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [agreeTerms, setAgreeTerms] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  const strength = useMemo(() => getStrength(password), [password]);
  const departments = college ? COLLEGE_DEPARTMENTS[college] || [] : [];

  const handleCollegeChange = (value: string) => {
    setCollege(value);
    setDepartment("");
  };

  const validate = () => {
    const errors: Record<string, string> = {};
    if (!firstName.trim()) errors.firstName = "First name is required";
    if (!lastName.trim()) errors.lastName = "Last name is required";
    if (!college) errors.college = "College is required";
    if (!department) errors.department = "Department is required";
    if (!studentId.trim()) errors.studentId = "Student ID is required";
    if (!email) errors.email = "Email is required";
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) errors.email = "Invalid email format";
    if (!password) errors.password = "Password is required";
    else if (password.length < 8) errors.password = "Password must be at least 8 characters";
    if (password !== confirmPassword) errors.confirmPassword = "Passwords do not match";
    if (!agreeTerms) errors.terms = "You must agree to the terms";
    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validate()) return;
    setLoading(true);
    setError("");

    const fullName = `${firstName.trim()} ${lastName.trim()}`;

    try {
      await scanApi.register(email, password, fullName);
      setSuccess(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Registration failed");
    } finally {
      setLoading(false);
    }
  };

  if (success) {
    return (
      <AuthLayout>
        <div className="text-center space-y-4 py-4">
          <div className="h-16 w-16 rounded-full bg-success/10 flex items-center justify-center mx-auto">
            <CheckCircle2 className="h-8 w-8 text-success" />
          </div>
          <h2 className="font-display text-2xl font-bold text-foreground">Account created successfully</h2>
          <p className="text-muted-foreground text-sm">
            Your account has been created successfully and now you can login to scan the document.
          </p>
          <Link to="/login">
            <Button variant="outline" className="mt-4">Go to login</Button>
          </Link>
        </div>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout>
      <div className="space-y-6">
        <div className="text-center">
          <h1 className="font-display text-2xl font-bold text-foreground">Create your account</h1>
          <p className="text-sm text-muted-foreground mt-1">Start scanning your thesis today</p>
        </div>

        {error && (
          <div className="bg-destructive/10 text-destructive text-sm rounded-lg px-4 py-3">{error}</div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <div className="relative">
                <User className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input placeholder="First name" className="pl-10" value={firstName} onChange={(e) => setFirstName(e.target.value)} />
              </div>
              {fieldErrors.firstName && <p className="text-destructive text-xs mt-1">{fieldErrors.firstName}</p>}
            </div>
            <div>
              <div className="relative">
                <User className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input placeholder="Last name" className="pl-10" value={lastName} onChange={(e) => setLastName(e.target.value)} />
              </div>
              {fieldErrors.lastName && <p className="text-destructive text-xs mt-1">{fieldErrors.lastName}</p>}
            </div>
          </div>

          <div>
            <div className="relative">
              <Building2 className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground z-10" />
              <Select value={college} onValueChange={handleCollegeChange}>
                <SelectTrigger className="pl-10">
                  <SelectValue placeholder="Select your college" />
                </SelectTrigger>
                <SelectContent>
                  {COLLEGES.map((c) => (
                    <SelectItem key={c} value={c}>{c}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            {fieldErrors.college && <p className="text-destructive text-xs mt-1">{fieldErrors.college}</p>}
          </div>

          {college && (
            <div>
              <div className="relative">
                <GraduationCap className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground z-10" />
                <Select value={department} onValueChange={setDepartment}>
                  <SelectTrigger className="pl-10">
                    <SelectValue placeholder="Select your department" />
                  </SelectTrigger>
                  <SelectContent>
                    {departments.map((d) => (
                      <SelectItem key={d} value={d}>{d}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              {fieldErrors.department && <p className="text-destructive text-xs mt-1">{fieldErrors.department}</p>}
            </div>
          )}

          <div>
            <div className="relative">
              <Hash className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input placeholder="Student ID" className="pl-10" value={studentId} onChange={(e) => setStudentId(e.target.value)} />
            </div>
            {fieldErrors.studentId && <p className="text-destructive text-xs mt-1">{fieldErrors.studentId}</p>}
          </div>

          <div>
            <div className="relative">
              <Mail className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input type="email" placeholder="Email address" className="pl-10" value={email} onChange={(e) => setEmail(e.target.value)} />
            </div>
            {fieldErrors.email && <p className="text-destructive text-xs mt-1">{fieldErrors.email}</p>}
          </div>

          <div>
            <div className="relative">
              <Lock className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                type={showPassword ? "text" : "password"}
                placeholder="Password"
                className="pl-10 pr-10"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
              <button type="button" className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground" onClick={() => setShowPassword(!showPassword)}>
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
            {password && (
              <div className="mt-2 space-y-1">
                <div className="flex gap-1">
                  {[1, 2, 3, 4].map((i) => (
                    <div key={i} className={`h-1.5 flex-1 rounded-full ${i <= strength.score ? strength.color : "bg-muted"}`} />
                  ))}
                </div>
                <p className="text-xs text-muted-foreground">Password strength: {strength.label}</p>
              </div>
            )}
            {fieldErrors.password && <p className="text-destructive text-xs mt-1">{fieldErrors.password}</p>}
          </div>

          <div>
            <div className="relative">
              <Lock className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                type={showPassword ? "text" : "password"}
                placeholder="Confirm password"
                className="pl-10"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
              />
            </div>
            {fieldErrors.confirmPassword && <p className="text-destructive text-xs mt-1">{fieldErrors.confirmPassword}</p>}
          </div>

          <div className="flex items-start gap-2">
            <Checkbox id="terms" checked={agreeTerms} onCheckedChange={(c) => setAgreeTerms(c === true)} className="mt-0.5" />
            <label htmlFor="terms" className="text-sm text-muted-foreground cursor-pointer leading-snug">
              I agree to the <a href="#" className="text-primary hover:underline">Terms of Service</a> and{" "}
              <a href="#" className="text-primary hover:underline">Privacy Policy</a>
            </label>
          </div>
          {fieldErrors.terms && <p className="text-destructive text-xs">{fieldErrors.terms}</p>}

          <Button type="submit" className="w-full bg-gradient-primary text-primary-foreground hover:opacity-90" disabled={loading}>
            {loading ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : null}
            Create Account
          </Button>
        </form>

        <p className="text-center text-sm text-muted-foreground">
          Already have an account?{" "}
          <Link to="/login" className="text-primary font-medium hover:underline">Sign in</Link>
        </p>
      </div>
    </AuthLayout>
  );
};

export default RegisterPage;
