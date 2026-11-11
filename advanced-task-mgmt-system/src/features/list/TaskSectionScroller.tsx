import { useEffect, useRef, useState, type ReactNode } from 'react';

interface TaskSectionScrollerProps {
    children: ReactNode;
}

// Adds top and bottom horizontal scroll controls around a `.task-section-group` element.
export default function TaskSectionScroller({ children }: TaskSectionScrollerProps) {
    const wrapperRef = useRef<HTMLDivElement>(null);
    const [scrollPosition, setScrollPosition] = useState({ left: 0, max: 0 });

    // Find the scrollable section rendered inside this wrapper.
    function getSection() {
        return wrapperRef.current?.querySelector<HTMLElement>('.task-section-group') ?? null;
    }

    useEffect(() => {
        const section = getSection();
        if (!section) return;

        const updateScrollPosition = () => {
            const max = Math.max(0, section.scrollWidth - section.clientWidth);

            // Snap to the end when the browser leaves a sub-pixel gap.
            if (max - section.scrollLeft > 0 && max - section.scrollLeft <= 1) {
                section.scrollLeft = max;
            }

            setScrollPosition({ left: section.scrollLeft, max });
        };

        updateScrollPosition();
        const resizeObserver = new ResizeObserver(updateScrollPosition);
        resizeObserver.observe(section);
        if (section.firstElementChild) {
            resizeObserver.observe(section.firstElementChild);
        }
        section.addEventListener('scroll', updateScrollPosition, { passive: true });
        window.addEventListener('resize', updateScrollPosition);

        return () => {
            resizeObserver.disconnect();
            section.removeEventListener('scroll', updateScrollPosition);
            window.removeEventListener('resize', updateScrollPosition);
        };
    }, []);

    function scrollByPage(direction: -1 | 1) {
        getSection()?.scrollBy({
            left: direction * (getSection()?.clientWidth ?? 0) * 0.8,
            behavior: 'smooth',
        });
    }

    function renderScrollControls(position: 'top' | 'bottom') {
        if (scrollPosition.max === 0) return null;

        const isAtRightEnd = scrollPosition.max - scrollPosition.left <= 1;
        const sliderValue = isAtRightEnd
            ? scrollPosition.max
            : Math.min(scrollPosition.left, scrollPosition.max);
        const sliderProgress = (sliderValue / scrollPosition.max) * 100;

        return (
            <div className="task-section-scroll-controls">
                <button
                    type="button"
                    aria-label={`Scroll task section left from ${position}`}
                    onClick={() => scrollByPage(-1)}
                    disabled={scrollPosition.left <= 0}
                >
                    &larr;
                </button>
                <input
                    type="range"
                    min="0"
                    max={scrollPosition.max}
                    value={sliderValue}
                    style={{
                        background: `linear-gradient(to right, var(--accent) ${sliderProgress}%, var(--border-color) ${sliderProgress}%)`,
                    }}
                    aria-label={`Scroll task section horizontally from ${position}`}
                    onChange={(event) => {
                        const section = getSection();
                        if (section) {
                            section.scrollLeft = Number(event.target.value);
                        }
                    }}
                />
                <button
                    type="button"
                    aria-label={`Scroll task section right from ${position}`}
                    onClick={() => scrollByPage(1)}
                    disabled={isAtRightEnd}
                >
                    &rarr;
                </button>
            </div>
        );
    }

    return (
        <div ref={wrapperRef} className="task-section-scroll-wrapper">
            {renderScrollControls('top')}
            {children}
            {renderScrollControls('bottom')}
        </div>
    );
}
