/*
 * The few icons of the screens, drawn here: WordPress exposes no icon library to
 * scripts. They take the colour of the text around them.
 */
const paths = {
	agent: 'M12 3v3M8 6h8a3 3 0 0 1 3 3v7a3 3 0 0 1-3 3H8a3 3 0 0 1-3-3V9a3 3 0 0 1 3-3zm1 6h.01M15 12h.01M9 16h6M2 12v2M22 12v2',
	approve: 'M9 12l2 2 4-4M12 3l8 3v6c0 4.5-3.2 7.8-8 9-4.8-1.2-8-4.500-8-9V6z',
	budget: 'M3 7h15a3 3 0 0 1 3 3v7a3 3 0 0 1-3 3H6a3 3 0 0 1-3-3zm0 0 12-4v4M16 14h2',
	check: 'M5 13l4 4L19 7',
	dashboard: 'M4 4h7v7H4zM13 4h7v5h-7zM13 11h7v9h-7zM4 13h7v7H4z',
	journal: 'M6 3h9l4 4v14H6zM15 3v4h4M9 12h6M9 16h6',
	plug: 'M9 3v5M15 3v5M7 8h10v4a5 5 0 0 1-10 0zM12 17v4',
	price: 'M12 3v18M16 6.500c-1-1-2.400-1.500-4-1.500-2.300 0-4 1.200-4 3.200 0 4.600 8 2.600 8 7.200 0 2.100-1.800 3.600-4 3.600-1.700 0-3.200-.6-4.200-1.700',
	stop: 'M8 3h8l5 5v8l-5 5H8l-5-5V8zM12 8v5M12 16h.01',
	task: 'M4 12l16-8-6 16-2.500-6.500z',
	warning: 'M12 4l9 16H3zM12 10v4M12 17h.01',
};

export function Icon( { name, size = 20 } ) {
	return (
		<svg
			className="adit-icon"
			width={ size }
			height={ size }
			viewBox="0 0 24 24"
			fill="none"
			stroke="currentColor"
			strokeWidth="1.8"
			strokeLinecap="round"
			strokeLinejoin="round"
			aria-hidden="true"
			focusable="false"
		>
			<path d={ paths[ name ] } />
		</svg>
	);
}
