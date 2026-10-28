import { useFlashToast } from '@/hooks/use-flash-toast';
import { useAppearance } from '@/hooks/use-appearance';
import { Toaster as Sonner, type ToasterProps } from 'sonner';

function Toaster({ ...props }: ToasterProps) {
    const { appearance } = useAppearance();

    useFlashToast();

    return (
        <Sonner
            theme={appearance}
            className="toaster group z-[500]"
            position="bottom-right"
            toastOptions={{
                classNames: {
                    toast: 'rounded-[8px] border border-border shadow-material font-sans',
                },
            }}
            style={
                {
                    '--normal-bg': 'var(--popover)',
                    '--normal-text': 'var(--popover-foreground)',
                    '--normal-border': 'var(--border)',
                    zIndex: 500,
                } as React.CSSProperties
            }
            {...props}
        />
    );
}

export { Toaster };
