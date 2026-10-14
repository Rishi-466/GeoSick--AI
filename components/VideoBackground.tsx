import React from 'react';

export const VideoBackground: React.FC = () => {
  // High-quality medical image matching the nurse/patient theme
  const imageUrl = "https://images.unsplash.com/photo-1576765608535-5f04d1e3f289?auto=format&fit=crop&q=80&w=2070";

  return (
    <div className="absolute inset-0 z-0 overflow-hidden bg-white">
      {/* Sharp image layer positioned to show the nurse clearly on the right */}
      <div 
        className="absolute inset-0 w-full h-full bg-cover bg-center"
        style={{ 
          backgroundImage: `url(${imageUrl})`,
          backgroundPosition: '65% center'
        }}
      />
      
      {/* Subtle left-side white fade to protect text legibility without clouding the image */}
      <div className="absolute inset-0 bg-gradient-to-r from-white/95 via-white/40 to-transparent"></div>
      
      {/* Extremely subtle top overlay for header buttons */}
      <div className="absolute inset-x-0 top-0 h-32 bg-gradient-to-b from-white/30 to-transparent"></div>
    </div>
  );
};