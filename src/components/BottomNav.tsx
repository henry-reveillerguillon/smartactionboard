import { Home, BarChart3, Bell } from 'lucide-react';
import { motion } from 'framer-motion';

type NavItem = 'home' | 'stats' | 'notifications';

interface BottomNavProps {
  active: NavItem;
  onNavigate: (item: NavItem) => void;
}

const BottomNav = ({ active, onNavigate }: BottomNavProps) => {
  const navItems = [
    { id: 'home' as NavItem, icon: Home, label: 'Accueil' },
    { id: 'stats' as NavItem, icon: BarChart3, label: 'Statistiques' },
    { id: 'notifications' as NavItem, icon: Bell, label: 'Alertes' },
  ];

  return (
    <nav className="bottom-nav">
      <div className="mx-auto flex justify-around items-center max-w-md md:max-w-2xl lg:max-w-4xl">
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = active === item.id;

          return (
            <button
              key={item.id}
              onClick={() => onNavigate(item.id)}
              className={`nav-item relative ${isActive ? 'nav-item-active' : ''}`}
            >
              <div className="relative">
                <Icon size={24} strokeWidth={isActive ? 2.5 : 2} />
                {isActive && (
                  <motion.div
                    layoutId="nav-indicator"
                    className="absolute -bottom-1 left-1/2 -translate-x-1/2 w-1 h-1 bg-primary rounded-full"
                    transition={{ type: 'spring', stiffness: 500, damping: 30 }}
                  />
                )}
              </div>
              <span className="text-xs mt-1 font-medium">{item.label}</span>
            </button>
          );
        })}
      </div>
    </nav>
  );
};

export default BottomNav;
