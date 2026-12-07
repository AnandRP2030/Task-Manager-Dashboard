1. What is a "Stale Closure"?

Break the two words apart:

Closure (JavaScript concept): When a function is created inside another function, it "closes over" (remembers) the variables from the scope where it was born.
In React, every render is a fresh call to Dashboard(). Render #1 has its own const isModalOpen = false. Render #2 (after clicking Add Task) has a brand new const isModalOpen = true.
Stale (outdated): Because useEffect(..., []) only ran on Render #1, handleShortcut was created during Render #1 and locked onto Render #1's snapshot (isModalOpen === false). 
Even after Render #2 changes isModalOpen to true, that old listener is still looking at the outdated ("stale") snapshot from Render #1.



(Interview bonus tip: If someone asks "Why is the cleanup function mandatory here?", your answer is: without removeEventListener,
every time isModalOpen toggles, you'd attach another duplicate listener to window—causing memory leaks and firing handleShortcut
multiple times per keypress!)

  useEffect(() => {
        // Short keys implementation.
        const handleShortcut = (e) => {
            if (e.key === SHORTCUTS.ESCAPE && isModalOpen) {
                setIsModalOpen(false);
                return;
            }

            const tagName = e.target.tagName?.toLowerCase();
            const isTyping = tagName === 'input' || tagName === 'textarea';

            if (isTyping) return;

            if (e.key.toLowerCase() === SHORTCUTS.ADD_TASK && !isModalOpen) {
                setIsModalOpen(true);
            }

        };

        window.addEventListener('keydown', handleShortcut);

        return () => {
            window.removeEventListener('keydown', handleShortcut);
        }

    }, []);


2. Interview soundbite: "Copying props into useState causes stale state if the prop updates while the component stays mounted. Only copy a prop into state when you explicitly want a disconnected initial value

Directly assigning props into state is an react anti pattern.


