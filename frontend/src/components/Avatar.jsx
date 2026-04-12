import React from 'react';

/**
 * Reusable Avatar component for FocusBuddy
 * Displays user's profile picture or auto-generated initials
 * 
 * @param {Object} props
 * @param {string} props.src - URL of the profile image
 * @param {string} props.name - Full name of the user
 * @param {string} props.size - 'sm' | 'md' | 'lg' | 'xl'
 * @param {string} props.className - Optional extra classes
 */
const Avatar = ({ src, name = 'User', size = 'md', className = '' }) => {
  const getInitials = (fullName) => {
    return fullName
      .split(' ')
      .map((n) => n[0])
      .join('')
      .toUpperCase()
      .slice(0, 2);
  };

  const getBgColor = (fullName) => {
    const colors = [
      'bg-sky-400 text-slate-900',
      'bg-purple-500 text-white',
      'bg-emerald-500 text-white',
      'bg-amber-500 text-white',
      'bg-rose-500 text-white',
      'bg-indigo-500 text-white'
    ];
    // Deterministic selection based on name
    let code = 0;
    for (let i = 0; i < fullName.length; i++) {
      code += fullName.charCodeAt(i);
    }
    return colors[code % colors.length];
  };

  const sizeClasses = {
    sm: 'w-8 h-8 text-[10px]',
    md: 'w-10 h-10 text-xs',
    lg: 'w-16 h-16 text-lg',
    xl: 'w-20 h-20 text-xl font-bold'
  };

  const currentSize = sizeClasses[size] || sizeClasses.md;

  if (src) {
    return (
      <img
        src={src}
        alt={name}
        className={`${currentSize} rounded-full object-cover border-2 border-border-faint ${className}`}
      />
    );
  }

  return (
    <div
      className={`${currentSize} rounded-full flex items-center justify-center font-bold tracking-tight shadow-sm ${getBgColor(name)} ${className}`}
    >
      {getInitials(name)}
    </div>
  );
};

export default Avatar;
