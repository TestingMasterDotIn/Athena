import { useState, useEffect } from 'react';

export const useContainerDimensions = (myRef: React.RefObject<HTMLElement>) => {
    const [dimensions, setDimensions] = useState({ width: 0, height: 0 });

    useEffect(() => {
        const getDimensions = () => ({
            width: myRef.current?.offsetWidth || 0,
            height: myRef.current?.offsetHeight || 0
        });

        const handleResize = () => {
            setDimensions(getDimensions());
        };

        if (myRef.current) {
            setDimensions(getDimensions());
        }

        const observer = new ResizeObserver(() => {
            handleResize();
        });

        if (myRef.current) {
            observer.observe(myRef.current);
        }

        return () => {
            observer.disconnect();
        };
    }, [myRef]);

    return dimensions;
};
