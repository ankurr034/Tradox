import React from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import { Compass, PieChart, ClipboardList, Filter, Bot } from 'lucide-react';
import { motion } from 'framer-motion';

const NAV_ITEMS = [
  { path: '/', label: 'Explore', icon: Compass },
  { path: '/screener', label: 'Screener', icon: Filter },
  { path: '/portfolio', label: 'Portfolio', icon: PieChart },
  { path: '/orders', label: 'Orders', icon: ClipboardList },
  { path: '/copilot', label: 'AI Copilot', icon: Bot, badge: 'AI' }
];

export default function BottomNav() {
  const location = useLocation();

  // Hide bottom nav on full-screen login / register pages
  if (['/login', '/register'].includes(location.pathname)) {
    return null;
  }

  return (
    <nav 
      aria-label="Mobile Navigation Dock"
      className="fixed bottom-0 inset-x-0 z-40 lg:hidden bg-[#06060a]/92 backdrop-blur-2xl border-t border-white/[0.08] shadow-[0_-8px_30px_rgba(0,0,0,0.5)] pb-[env(safe-area-inset-bottom,0px)]"
    >
      <div className="flex items-center justify-around h-14 sm:h-16 px-1 sm:px-3 max-w-lg mx-auto">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = location.pathname === item.path;

          return (
            <NavLink
              key={item.path}
              to={item.path}
              className={`relative flex flex-col items-center justify-center flex-1 h-full py-1 text-center select-none transition-all duration-200 no-underline group ${
                isActive ? 'text-primary' : 'text-zinc-500 hover:text-zinc-300'
              }`}
            >
              <div className="relative flex items-center justify-center">
                <Icon 
                  size={20} 
                  strokeWidth={isActive ? 2.5 : 2}
                  className={`transition-transform duration-200 ${
                    isActive ? 'scale-110 text-primary' : 'group-hover:scale-105'
                  }`} 
                />
                {item.badge && (
                  <span className="absolute -top-1.5 -right-3 px-1 py-0.2 bg-gradient-to-r from-red-500 to-amber-500 text-white text-[8px] font-black rounded-full leading-tight">
                    {item.badge}
                  </span>
                )}
                {isActive && (
                  <motion.div
                    layoutId="activeBottomTab"
                    className="absolute -bottom-1.5 w-1 h-1 bg-primary rounded-full shadow-[0_0_8px_rgba(229,62,62,0.8)]"
                    transition={{ type: 'spring', stiffness: 500, damping: 30 }}
                  />
                )}
              </div>
              <span className={`text-[10px] sm:text-[11px] font-bold mt-1 tracking-tight truncate max-w-[64px] ${
                isActive ? 'text-primary font-black' : 'text-zinc-500'
              }`}>
                {item.label}
              </span>
            </NavLink>
          );
        })}
      </div>
    </nav>
  );
}
