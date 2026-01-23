import { motion } from 'framer-motion';
import { TrendingUp, Sparkles, ArrowUp, CircleUserRound } from 'lucide-react';
import { BarChart, Bar, XAxis, YAxis, ResponsiveContainer, PieChart, Pie, Cell, LineChart, Line, Tooltip } from 'recharts';
import BottomNav from '@/components/BottomNav';
import { useNavigate } from 'react-router-dom';
import { useActions } from '@/hooks/useActions';

const Stats = () => {
  const navigate = useNavigate();
  const { actions, completedActions } = useActions();

  // Calculate stats
  const totalCompleted = completedActions.length;
  const totalRevenue = completedActions.reduce((sum, a) => sum + (a.revenue_impact || 120), 0);

  // Weekly data (mock for visualization)
  const weeklyData = [
    { day: 'Lun', completed: 3, revenue: 360 },
    { day: 'Mar', completed: 2, revenue: 240 },
    { day: 'Mer', completed: 4, revenue: 480 },
    { day: 'Jeu', completed: 3, revenue: 360 },
    { day: 'Ven', completed: 5, revenue: 600 },
    { day: 'Sam', completed: 4, revenue: 480 },
    { day: 'Dim', completed: totalCompleted, revenue: totalRevenue },
  ];

  // Category breakdown
  const categoryData = [
    { 
      name: 'Stock', 
      value: actions.filter(a => a.category === 'STOCK' && a.status === 'done').length,
      color: 'hsl(var(--category-stock))'
    },
    { 
      name: 'Client', 
      value: actions.filter(a => a.category === 'CLIENT' && a.status === 'done').length,
      color: 'hsl(var(--category-client))'
    },
    { 
      name: 'Merch', 
      value: actions.filter(a => a.category === 'MERCH' && a.status === 'done').length,
      color: 'hsl(var(--category-merch))'
    },
  ];

  const totalCategoryActions = categoryData.reduce((sum, c) => sum + c.value, 0);

  // Revenue trend
  const revenueTrend = [
    { week: 'S1', revenue: 1200 },
    { week: 'S2', revenue: 1450 },
    { week: 'S3', revenue: 1320 },
    { week: 'S4', revenue: totalRevenue + 1500 },
  ];

  return (
    <div className="app-container">
      {/* Header */}
      <header className="safe-top px-5 pb-4 bg-card border-b border-border">
        <div className="flex items-start justify-between">
          <div>
            <h1 className="text-2xl font-bold text-foreground">Performance</h1>
            <p className="text-muted-foreground text-sm mt-0.5">Vos statistiques hebdomadaires</p>
          </div>
          <button
            onClick={() => navigate('/profile')}
            className="mt-0.5 text-muted-foreground hover:text-foreground transition-colors"
            aria-label="Mon profil"
          >
            <CircleUserRound className="w-6 h-6" />
          </button>
        </div>
      </header>

      {/* Main Content */}
      <main className="px-5 py-6 space-y-6">
        {/* KPI Cards */}
        <div className="grid grid-cols-2 gap-3">
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="bg-card rounded-2xl p-4 border border-border"
          >
            <div className="flex items-center gap-2 mb-2">
              <div className="w-8 h-8 rounded-lg bg-success/10 flex items-center justify-center">
                <TrendingUp className="w-4 h-4 text-success" />
              </div>
              <span className="text-xs text-muted-foreground font-medium">Terminées</span>
            </div>
            <p className="text-2xl font-bold text-foreground">{totalCompleted}</p>
            <div className="flex items-center gap-1 mt-1">
              <ArrowUp className="w-3 h-3 text-success" />
              <span className="text-xs text-success font-medium">+12% vs semaine dernière</span>
            </div>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1 }}
            className="bg-card rounded-2xl p-4 border border-border"
          >
            <div className="flex items-center gap-2 mb-2">
              <div className="w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center">
                <Sparkles className="w-4 h-4 text-primary" />
              </div>
              <span className="text-xs text-muted-foreground font-medium">Revenu</span>
            </div>
            <p className="text-2xl font-bold text-foreground">€{totalRevenue}</p>
            <div className="flex items-center gap-1 mt-1">
              <ArrowUp className="w-3 h-3 text-success" />
              <span className="text-xs text-success font-medium">+8% sécurisé</span>
            </div>
          </motion.div>
        </div>

        {/* Weekly Activity Chart */}
        <motion.section
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2 }}
          className="bg-card rounded-2xl p-5 border border-border"
        >
          <h3 className="font-semibold text-foreground mb-4">Activité hebdomadaire</h3>
          <div className="h-40">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={weeklyData}>
                <XAxis 
                  dataKey="day" 
                  axisLine={false} 
                  tickLine={false}
                  tick={{ fontSize: 12, fill: 'hsl(var(--muted-foreground))' }}
                />
                <YAxis hide />
                <Tooltip
                  contentStyle={{
                    background: 'hsl(var(--card))',
                    border: '1px solid hsl(var(--border))',
                    borderRadius: '8px',
                    fontSize: '12px'
                  }}
                />
                <Bar 
                  dataKey="completed" 
                  fill="hsl(var(--primary))" 
                  radius={[4, 4, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </motion.section>

        {/* Category Breakdown */}
        <motion.section
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.3 }}
          className="bg-card rounded-2xl p-5 border border-border"
        >
          <h3 className="font-semibold text-foreground mb-4">Par catégorie</h3>
          <div className="flex items-center gap-4">
            <div className="w-28 h-28">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={categoryData}
                    cx="50%"
                    cy="50%"
                    innerRadius={30}
                    outerRadius={50}
                    paddingAngle={2}
                    dataKey="value"
                  >
                    {categoryData.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={entry.color} />
                    ))}
                  </Pie>
                </PieChart>
              </ResponsiveContainer>
            </div>
            <div className="flex-1 space-y-3">
              {categoryData.map((cat) => (
                <div key={cat.name} className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <div 
                      className="w-3 h-3 rounded-full" 
                      style={{ backgroundColor: cat.color }}
                    />
                    <span className="text-sm text-foreground">{cat.name}</span>
                  </div>
                  <span className="text-sm font-semibold text-foreground">
                    {cat.value} ({totalCategoryActions > 0 ? Math.round((cat.value / totalCategoryActions) * 100) : 0}%)
                  </span>
                </div>
              ))}
            </div>
          </div>
        </motion.section>

        {/* Revenue Trend */}
        <motion.section
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.4 }}
          className="bg-card rounded-2xl p-5 border border-border"
        >
          <h3 className="font-semibold text-foreground mb-4">Tendance du revenu</h3>
          <div className="h-32">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={revenueTrend}>
                <XAxis 
                  dataKey="week" 
                  axisLine={false} 
                  tickLine={false}
                  tick={{ fontSize: 12, fill: 'hsl(var(--muted-foreground))' }}
                />
                <YAxis hide />
                <Tooltip
                  contentStyle={{
                    background: 'hsl(var(--card))',
                    border: '1px solid hsl(var(--border))',
                    borderRadius: '8px',
                    fontSize: '12px'
                  }}
                  formatter={(value) => [`€${value}`, 'Revenu']}
                />
                <Line 
                  type="monotone" 
                  dataKey="revenue" 
                  stroke="hsl(var(--success))" 
                  strokeWidth={2}
                  dot={{ fill: 'hsl(var(--success))', strokeWidth: 0, r: 4 }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </motion.section>
      </main>

      <BottomNav active="stats" onNavigate={(item) => {
        if (item === 'home') navigate('/');
        else if (item === 'notifications') navigate('/notifications');
      }} />
    </div>
  );
};

export default Stats;
