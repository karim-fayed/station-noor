import React, { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import {
  Brain,
  Activity,
  Zap,
  TrendingUp,
  Settings,
  BarChart3,
  Cpu,
  Network,
  Play,
  Pause,
  RotateCcw,
  Gauge,
  Waves,
  Target
} from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useLanguage } from '@/i18n/LanguageContext';
import { useNeuroFractal } from '@/hooks/useNeuroFractal';
import AnalyticsDashboard from '../analytics/AnalyticsDashboard';
import AdminLayout from '@/components/admin/AdminLayout';

interface NeuroFractalDashboardProps {
  className?: string;
}

const NeuroFractalDashboard: React.FC<NeuroFractalDashboardProps> = ({
  className = ''
}) => {
  const { language } = useLanguage();
  const [activeTab, setActiveTab] = useState('overview');

  const {
    neuroState,
    isConnected,
    metrics,
    connect,
    disconnect,
    optimizeParameters,
    getMetrics
  } = useNeuroFractal();

  useEffect(() => {
    if (isConnected) {
      getMetrics();
    }
  }, [isConnected, getMetrics]);

  const handleOptimize = async () => {
    try {
      await optimizeParameters();
    } catch (error) {
      console.error('Optimization failed:', error);
    }
  };

  const MetricCard = ({
    title,
    value,
    unit,
    icon: Icon,
    color,
    trend
  }: {
    title: string;
    value: number;
    unit: string;
    icon: any;
    color: string;
    trend?: number;
  }) => (
    <Card>
      <CardContent className="p-6">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-sm font-medium text-gray-600 dark:text-gray-400">
              {title}
            </p>
            <div className="flex items-baseline gap-2">
              <p className="text-2xl font-bold">{value.toFixed(2)}</p>
              <span className="text-sm text-gray-500">{unit}</span>
            </div>
            {trend !== undefined && (
              <div className={`flex items-center gap-1 text-sm ${trend > 0 ? 'text-green-600' : 'text-red-600'
                }`}>
                <TrendingUp className={`w-4 h-4 ${trend < 0 ? 'rotate-180' : ''}`} />
                {Math.abs(trend).toFixed(1)}%
              </div>
            )}
          </div>
          <div className={`p-3 rounded-full ${color}`}>
            <Icon className="w-6 h-6 text-white" />
          </div>
        </div>
      </CardContent>
    </Card>
  );

  return (
    <AdminLayout
      title={language === 'ar' ? 'لوحة تحكم NeuroFractal' : 'NeuroFractal Dashboard'}
      subtitle={language === 'ar'
        ? 'مراقبة وتحليل النظام العصبي المتطور'
        : 'Monitor and analyze the advanced neural system'
      }
    >
      <div className={`space-y-6 ${className}`} dir={language === 'ar' ? 'rtl' : 'ltr'}>
        {/* Control Panel */}
        <div className="flex flex-wrap gap-4 mb-6">
          <Button
            variant={isConnected ? "destructive" : "default"}
            onClick={isConnected ? disconnect : connect}
            className="flex items-center gap-2"
          >
            {isConnected ? (
              <>
                <Pause className="w-4 h-4" />
                {language === 'ar' ? 'قطع الاتصال' : 'Disconnect'}
              </>
            ) : (
              <>
                <Play className="w-4 h-4" />
                {language === 'ar' ? 'الاتصال' : 'Connect'}
              </>
            )}
          </Button>

          <Button
            onClick={handleOptimize}
            disabled={!isConnected}
            className="flex items-center gap-2"
          >
            <Zap className="w-4 h-4" />
            {language === 'ar' ? 'تحسين' : 'Optimize'}
          </Button>

          <Button
            variant="outline"
            onClick={() => window.location.reload()}
            className="flex items-center gap-2"
          >
            <RotateCcw className="w-4 h-4" />
            {language === 'ar' ? 'إعادة تحميل' : 'Refresh'}
          </Button>
        </div>

        {/* Connection Status */}
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <div className={`w-3 h-3 rounded-full ${isConnected ? 'bg-green-500' : 'bg-red-500'
                }`} />
              <span className="font-medium">
                {isConnected
                  ? (language === 'ar' ? 'متصل بالنظام العصبي' : 'Connected to Neural System')
                  : (language === 'ar' ? 'غير متصل' : 'Disconnected')
                }
              </span>
              {isConnected && neuroState && (
                <Badge variant="outline">
                  coherence: {(neuroState.coherence * 100).toFixed(0)}%
                </Badge>
              )}
            </div>
          </CardContent>
        </Card>

        {/* Metrics Grid */}
        {metrics && (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            <MetricCard
              title={language === 'ar' ? 'التماسك العصبي' : 'Neural Coherence'}
              value={metrics.coherence}
              unit="%"
              icon={Brain}
              color="bg-purple-500"
              trend={metrics.coherenceTrend}
            />
            <MetricCard
              title={language === 'ar' ? 'الرنين الكمي' : 'Quantum Resonance'}
              value={metrics.resonance}
              unit="Hz"
              icon={Activity}
              color="bg-blue-500"
              trend={metrics.resonanceTrend}
            />
            <MetricCard
              title={language === 'ar' ? 'البعد الفراكتلي' : 'Fractal Dimension'}
              value={metrics.fractalDimension}
              unit=""
              icon={Network}
              color="bg-green-500"
              trend={metrics.fractalTrend}
            />
            <MetricCard
              title={language === 'ar' ? 'الكفاءة الحاسوبية' : 'Computational Efficiency'}
              value={metrics.efficiency}
              unit="%"
              icon={Cpu}
              color="bg-orange-500"
              trend={metrics.efficiencyTrend}
            />
          </div>
        )}

        {/* Detailed Tabs */}
        <Tabs value={activeTab} onValueChange={setActiveTab}>
          <TabsList className="grid w-full grid-cols-4">
            <TabsTrigger value="overview">
              {language === 'ar' ? 'نظرة عامة' : 'Overview'}
            </TabsTrigger>
            <TabsTrigger value="performance">
              {language === 'ar' ? 'الأداء' : 'Performance'}
            </TabsTrigger>
            <TabsTrigger value="neural">
              {language === 'ar' ? 'الشبكة العصبية' : 'Neural Network'}
            </TabsTrigger>
            <TabsTrigger value="analytics">
              {language === 'ar' ? 'التحليلات' : 'Analytics'}
            </TabsTrigger>
          </TabsList>

          <TabsContent value="overview" className="space-y-6">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* Neural State Visualization */}
              <Card>
                <CardHeader>
                  <CardTitle>
                    {language === 'ar' ? 'حالة النظام العصبي' : 'Neural System State'}
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  {neuroState ? (
                    <div className="space-y-4">
                      <div>
                        <div className="flex justify-between text-sm mb-2">
                          <span>{language === 'ar' ? 'التماسك' : 'Coherence'}</span>
                          <span>{(neuroState.coherence * 100).toFixed(1)}%</span>
                        </div>
                        <Progress value={neuroState.coherence * 100} className="h-2" />
                      </div>
                      <div>
                        <div className="flex justify-between text-sm mb-2">
                          <span>{language === 'ar' ? 'الرنين' : 'Resonance'}</span>
                          <span>{(neuroState.resonance * 100).toFixed(1)}%</span>
                        </div>
                        <Progress value={neuroState.resonance * 100} className="h-2" />
                      </div>
                      <div>
                        <div className="flex justify-between text-sm mb-2">
                          <span>{language === 'ar' ? 'الاستقرار' : 'Stability'}</span>
                          <span>{(neuroState.stability * 100).toFixed(1)}%</span>
                        </div>
                        <Progress value={neuroState.stability * 100} className="h-2" />
                      </div>
                    </div>
                  ) : (
                    <p className="text-gray-500">
                      {language === 'ar' ? 'لا توجد بيانات متاحة' : 'No data available'}
                    </p>
                  )}
                </CardContent>
              </Card>

              {/* System Health */}
              <Card>
                <CardHeader>
                  <CardTitle>
                    {language === 'ar' ? 'صحة النظام' : 'System Health'}
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="text-sm">
                        {language === 'ar' ? 'حالة الاتصال' : 'Connection Status'}
                      </span>
                      <Badge variant={isConnected ? 'default' : 'destructive'}>
                        {isConnected
                          ? (language === 'ar' ? 'متصل' : 'Connected')
                          : (language === 'ar' ? 'غير متصل' : 'Disconnected')
                        }
                      </Badge>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-sm">
                        {language === 'ar' ? 'ذاكرة النظام' : 'System Memory'}
                      </span>
                      <span className="text-sm font-medium">2.4 GB / 8 GB</span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-sm">
                        {language === 'ar' ? 'استخدام CPU' : 'CPU Usage'}
                      </span>
                      <span className="text-sm font-medium">45%</span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-sm">
                        {language === 'ar' ? 'آخر تحديث' : 'Last Update'}
                      </span>
                      <span className="text-sm font-medium">
                        {new Date().toLocaleTimeString()}
                      </span>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </div>
          </TabsContent>

          <TabsContent value="performance" className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle>
                  {language === 'ar' ? 'مقاييس الأداء' : 'Performance Metrics'}
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-center py-8">
                  <BarChart3 className="w-12 h-12 mx-auto text-gray-400 mb-4" />
                  <p className="text-gray-500">
                    {language === 'ar'
                      ? 'مخططات الأداء ستظهر هنا'
                      : 'Performance charts will be displayed here'
                    }
                  </p>
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="neural" className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle>
                  {language === 'ar' ? 'الشبكة العصبية' : 'Neural Network'}
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-center py-8">
                  <Brain className="w-12 h-12 mx-auto text-gray-400 mb-4" />
                  <p className="text-gray-500">
                    {language === 'ar'
                      ? 'تمثيل الشبكة العصبية سيظهر هنا'
                      : 'Neural network visualization will be displayed here'
                    }
                  </p>
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="analytics" className="space-y-6">
            <AnalyticsDashboard />
          </TabsContent>
        </Tabs>
      </div>
    </AdminLayout>
  );
};

export default NeuroFractalDashboard;
