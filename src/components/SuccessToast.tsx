import { motion, AnimatePresence } from 'framer-motion';
import { CheckCircle2, TrendingUp } from 'lucide-react';

interface SuccessToastProps {
  show: boolean;
  message: string;
}

const SuccessToast = ({ show, message }: SuccessToastProps) => {
  return (
    <AnimatePresence>
      {show && (
        <motion.div
          initial={{ opacity: 0, y: 50, scale: 0.9 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 20, scale: 0.95 }}
          className="fixed bottom-24 left-4 right-4 mx-auto z-50 max-w-md md:max-w-2xl lg:max-w-4xl"
        >
          <div className="bg-success text-success-foreground rounded-2xl p-4 shadow-lg flex items-center gap-3">
            <motion.div
              initial={{ scale: 0 }}
              animate={{ scale: 1 }}
              transition={{ delay: 0.1, type: 'spring', stiffness: 500 }}
              className="w-10 h-10 bg-success-foreground/20 rounded-full flex items-center justify-center"
            >
              <CheckCircle2 className="w-6 h-6" />
            </motion.div>
            <div className="flex-1">
              <p className="font-semibold">Action completed!</p>
              <div className="flex items-center gap-1.5 text-sm opacity-90">
                <TrendingUp size={14} />
                <span>{message}</span>
              </div>
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};

export default SuccessToast;
