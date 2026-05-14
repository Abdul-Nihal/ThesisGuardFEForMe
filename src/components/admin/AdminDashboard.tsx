import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { LayoutDashboard, FileText, Users, BarChart3, ListChecks } from "lucide-react";
import AdminTemplates from "./AdminTemplates";
import AdminUsers from "./AdminUsers";
import AdminScans from "./AdminScans";
import AdminAnalytics from "./AdminAnalytics";
import AdminReferenceLists from "./AdminReferenceLists";

const AdminDashboard = () => {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-foreground">Admin Dashboard</h1>
        <p className="text-muted-foreground text-sm mt-1">
          Manage templates, users, and platform analytics
        </p>
      </div>

      <Tabs defaultValue="templates" className="w-full">
        <div className="overflow-x-auto -mx-4 px-4 sm:mx-0 sm:px-0">
          <TabsList className="bg-muted/60 w-full sm:w-auto min-w-max">
            <TabsTrigger value="templates" className="gap-1.5">
              <FileText className="h-4 w-4" />
              <span className="hidden sm:inline">Templates</span>
            </TabsTrigger>
            <TabsTrigger value="scans" className="gap-1.5">
              <LayoutDashboard className="h-4 w-4" />
              <span className="hidden sm:inline">All Scans</span>
            </TabsTrigger>
            <TabsTrigger value="users" className="gap-1.5">
              <Users className="h-4 w-4" />
              <span className="hidden sm:inline">Users</span>
            </TabsTrigger>
            <TabsTrigger value="analytics" className="gap-1.5">
              <BarChart3 className="h-4 w-4" />
              <span className="hidden sm:inline">Analytics</span>
            </TabsTrigger>
            <TabsTrigger value="reference-lists" className="gap-1.5">
              <ListChecks className="h-4 w-4" />
              <span className="hidden sm:inline">Lists</span>
            </TabsTrigger>
          </TabsList>
        </div>

        <TabsContent value="templates">
          <AdminTemplates />
        </TabsContent>
        <TabsContent value="scans">
          <AdminScans />
        </TabsContent>
        <TabsContent value="users">
          <AdminUsers />
        </TabsContent>
        <TabsContent value="analytics">
          <AdminAnalytics />
        </TabsContent>
        <TabsContent value="reference-lists">
          <AdminReferenceLists />
        </TabsContent>
      </Tabs>
    </div>
  );
};

export default AdminDashboard;
