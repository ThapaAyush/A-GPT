import React from 'react';

const AuthLayout = ({ children }: { children: React.ReactNode }) => {
    return (
        <div>
            <section className="flex min-h-dvh flex-col items-center justify-center px-4 pt-[max(1.5rem,env(safe-area-inset-top))] pb-[max(1.5rem,env(safe-area-inset-bottom))]">
                <div className="w-full max-w-md">{children}</div>
            </section>
        </div>
    );
};

export default AuthLayout;