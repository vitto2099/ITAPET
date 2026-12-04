import React from 'react';
import { UserRole } from '../types';
import { AuthFormPanel } from './AuthFormPanel';

interface AuthModalProps {
  isOpen: boolean;
  initialMode: 'login' | 'register';
  initialProfileType?: 'citizen' | 'vet';
  onClose: () => void;
  onSuccess: (role: UserRole) => void;
}

export const AuthModal: React.FC<AuthModalProps> = ({
  isOpen,
  initialMode,
  initialProfileType = 'citizen',
  onClose,
  onSuccess
}) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-900/60 backdrop-blur-xs font-sans">
      <div className="w-full max-w-md max-h-[94vh] flex">
        <AuthFormPanel
          initialMode={initialMode}
          initialProfileType={initialProfileType}
          onClose={onClose}
          onSuccess={onSuccess}
        />
      </div>
    </div>
  );
};
