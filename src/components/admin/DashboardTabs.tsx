import React from "react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { FileSpreadsheet, MapPin, BarChart, Bell, Globe } from "lucide-react";
import ExcelImportExport from "./ExcelImportExport";
import StationsTable from "./StationsTable";
import { GasStation, SaudiCity } from "@/types/station";
import { motion } from "framer-motion";
import AnalyticsDashboard from '../analytics/AnalyticsDashboard';
import { useLanguage } from "@/i18n/LanguageContext";
import { fetchCities } from "@/services/cityService";
import RegionsTable from "./RegionsTable";
import RegionsStats from "./RegionsStats";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Plus } from "lucide-react";
import AddCityDialog from "./AddCityDialog";

interface DashboardTabsProps {
  stations: GasStation[];
  onEdit: (station: GasStation) => void;
  onDelete: (station: GasStation) => void;
  filterType?: 'all' | 'duplicates';
  userRole?: string | null;
  userPermissions?: string[];
}

const DashboardTabs = ({ stations, onEdit, onDelete, filterType = 'all', userRole, userPermissions = [] }: DashboardTabsProps) => {
  const { t } = useLanguage();
  const { toast } = useToast();
  const [regions, setRegions] = React.useState<SaudiCity[]>([]);
  const [isRegionsLoading, setIsRegionsLoading] = React.useState(false);
  const [isAddCityDialogOpen, setIsAddCityDialogOpen] = React.useState(false);
  const [refreshTrigger, setRefreshTrigger] = React.useState(0);
  const [regionsDuplicateCount, setRegionsDuplicateCount] = React.useState<number>(0);
  const [regionsFilterType, setRegionsFilterType] = React.useState<"all" | "duplicates">("all");

  const tabVariants = {
    hidden: { opacity: 0, y: 20 },
    visible: { opacity: 1, y: 0, transition: { duration: 0.5 } }
  };

  React.useEffect(() => {
    const loadRegions = async () => {
      try {
        setIsRegionsLoading(true);
        const cities = await fetchCities();
        setRegions(cities);
      } catch (error) {
        console.error("Error fetching regions:", error);
      } finally {
        setIsRegionsLoading(false);
      }
    };
    loadRegions();
  }, [refreshTrigger]);

  const refreshRegions = () => setRefreshTrigger(p => p + 1);

  const handleCityAdded = (newCity: SaudiCity) => {
    refreshRegions();
    toast({
      title: t('dashboard', 'addCitySuccess'),
      description: `${t('dashboard', 'addCitySuccessDesc').replace('بنجاح', '')} ${newCity.nameAr || newCity.nameEn} بنجاح`,
    });
  };

  return (
    <Tabs defaultValue="stations" className="mb-6">
      <TabsList className="mb-8 bg-white shadow-lg border border-purple-100 p-1 rounded-xl h-14 flex items-stretch">
        <TabsTrigger
          value="stations"
          className="rounded-lg px-3 sm:px-6 font-bold data-[state=active]:bg-gradient-to-r data-[state=active]:from-noor-purple data-[state=active]:to-noor-orange data-[state=active]:text-white data-[state=active]:shadow-lg transition-all duration-300 flex-1 flex items-center justify-center gap-2"
        >
          <MapPin size={18} /> <span className="hidden sm:inline">{t('dashboard', 'stations')}</span>
        </TabsTrigger>
        <TabsTrigger
          value="regions"
          className="rounded-lg px-3 sm:px-6 font-bold data-[state=active]:bg-gradient-to-r data-[state=active]:from-noor-purple data-[state=active]:to-noor-orange data-[state=active]:text-white data-[state=active]:shadow-lg transition-all duration-300 flex-1 flex items-center justify-center gap-2"
        >
          <Globe size={18} /> <span className="hidden sm:inline">{t('dashboard', 'regions')}</span>
        </TabsTrigger>
        {(userRole === 'owner' || userPermissions.includes('view_database')) && (
          <TabsTrigger
            value="import-export"
            className="rounded-lg px-3 sm:px-6 font-bold data-[state=active]:bg-gradient-to-r data-[state=active]:from-noor-purple data-[state=active]:to-noor-orange data-[state=active]:text-white data-[state=active]:shadow-lg transition-all duration-300 flex-1 flex items-center justify-center gap-2"
          >
            <FileSpreadsheet size={18} /> <span className="hidden sm:inline">{t('dashboard', 'importExport')}</span>
          </TabsTrigger>
        )}
        {(userRole === 'owner' || userPermissions.includes('view_system_data')) && (
          <TabsTrigger
            value="analytics"
            className="rounded-lg px-3 sm:px-6 font-bold data-[state=active]:bg-gradient-to-r data-[state=active]:from-noor-purple data-[state=active]:to-noor-orange data-[state=active]:text-white data-[state=active]:shadow-lg transition-all duration-300 flex-1 flex items-center justify-center gap-2"
          >
            <BarChart size={18} /> <span className="hidden sm:inline">{t('dashboard', 'analytics')}</span>
          </TabsTrigger>
        )}
      </TabsList>

      <motion.div
        initial="hidden"
        animate="visible"
        variants={tabVariants}
      >
        <TabsContent key="stations" value="stations" className="bg-white rounded-lg shadow-lg p-6 border border-purple-100">
          <StationsTable
            stations={stations}
            onEdit={onEdit}
            onDelete={onDelete}
            filterType={filterType}
            userRole={userRole}
            userPermissions={userPermissions}
          />
        </TabsContent>

        <TabsContent key="regions" value="regions" className="bg-white rounded-lg shadow-lg p-6 border border-purple-100 space-y-6">
          <div className="flex justify-between items-center mb-6 border-b pb-4">
            <h3 className="text-xl font-bold text-gray-900">{t('dashboard', 'regions')}</h3>
            {(userRole === 'owner' || userPermissions.includes('add_region')) && (
              <Button
                onClick={() => setIsAddCityDialogOpen(true)}
                className="bg-noor-purple hover:bg-noor-purple/90"
                size="sm"
              >
                <Plus className="h-4 w-4 ml-2" />
                {t('dashboard', 'addRegionBtn')}
              </Button>
            )}
          </div>
          {isRegionsLoading ? (
            <div className="flex justify-center p-12"><div className="animate-spin rounded-full h-8 w-8 border-b-2 border-noor-purple"></div></div>
          ) : (
            <>
              <RegionsStats
                regions={regions}
                duplicateCount={regionsDuplicateCount}
                onFilterDuplicates={() => setRegionsFilterType((prev) => (prev === "duplicates" ? "all" : "duplicates"))}
                isDuplicatesFiltered={regionsFilterType === "duplicates"}
              />
              <RegionsTable
                regions={regions}
                onRegionUpdated={refreshRegions}
                onRegionDeleted={refreshRegions}
                userRole={userRole}
                userPermissions={userPermissions}
                initialFilterType={regionsFilterType}
                onDuplicateCountChange={setRegionsDuplicateCount}
              />
            </>
          )}
        </TabsContent>

        {(userRole === 'owner' || userPermissions.includes('view_database')) && (
          <TabsContent key="import-export" value="import-export" className="bg-white rounded-lg shadow-lg p-6 border border-purple-100">
            <ExcelImportExport />
          </TabsContent>
        )}

        {(userRole === 'owner' || userPermissions.includes('view_system_data')) && (
          <TabsContent key="analytics" value="analytics" className="space-y-6">
            <AnalyticsDashboard />
          </TabsContent>
        )}
      </motion.div>

      <AddCityDialog
        isOpen={isAddCityDialogOpen}
        onClose={() => setIsAddCityDialogOpen(false)}
        onCityAdded={handleCityAdded}
      />
    </Tabs>
  );
};

export default DashboardTabs;
