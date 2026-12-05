import React from 'react';

const AuthLayout = ({ children }: { children: React.ReactNode }) => {
    return (
        <div>
            <section className="flex flex-col h-screen items-center justify-center">
                <div className="w-full max-w-md">{children}</div>
            </section>
        </div>
    );
};

export default AuthLayout;