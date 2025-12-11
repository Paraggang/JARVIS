import React from 'react';
import { ChatMessage } from '../types';

interface HUDProps {
    history: ChatMessage[];
}

const HUD: React.FC<HUDProps> = ({ history }) => {
    return (
        <div className="absolute top-0 right-0 h-full w-80 p-6 pointer-events-none flex flex-col justify-end overflow-hidden z-10">
            <div className="flex flex-col gap-2 mask-linear-fade">
                {history.slice(-4).map((msg, i) => (
                    <div 
                        key={msg.timestamp + i}
                        className={`p-3 rounded-lg border-l-2 backdrop-blur-sm text-sm font-sans
                            ${msg.role === 'user' 
                                ? 'border-purple/50 bg-purple/10 text-purple-200 ml-8' 
                                : 'border-neon/50 bg-neon/10 text-cyan-200 mr-8'
                            }`}
                    >
                        <div className="opacity-50 text-[10px] uppercase tracking-wider mb-1">
                            {msg.role === 'user' ? 'CMD >>' : 'SYS >>'}
                        </div>
                        {msg.text}
                    </div>
                ))}
            </div>
        </div>
    );
};

export default HUD;
