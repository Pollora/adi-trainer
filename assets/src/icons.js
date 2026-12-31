/*
 * The few icons of the screens, drawn here: WordPress exposes no icon library to
 * scripts. They take the colour of the text around them.
 */
const paths = {
	agents: 'M9 11a3.5 3.5 0 1 0 0-7 3.500 3.500 0 0 0 0 7zM3 20c0-3.300 2.700-6 6-6s6 2.700 6 6M16 4.500a3.500 3.500 0 0 1 0 6.500M17.500 14.500c2.100.8 3.500 2.900 3.500 5.500',
	approvals: 'M9 12l2 2 4-4M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z',
	budgets: 'M3 7h15a3 3 0 0 1 3 3v7a3 3 0 0 1-3 3H6a3 3 0 0 1-3-3zm0 0 12-4v4M16 14h2',
	agent: 'M12 3v3M8 6h8a3 3 0 0 1 3 3v7a3 3 0 0 1-3 3H8a3 3 0 0 1-3-3V9a3 3 0 0 1 3-3zm1 6h.01M15 12h.01M9 16h6M2 12v2M22 12v2',
	approve: 'M9 12l2 2 4-4M12 3l8 3v6c0 4.5-3.2 7.8-8 9-4.8-1.2-8-4.500-8-9V6z',
	budget: 'M3 7h15a3 3 0 0 1 3 3v7a3 3 0 0 1-3 3H6a3 3 0 0 1-3-3zm0 0 12-4v4M16 14h2',
	check: 'M5 13l4 4L19 7',
	dashboard: 'M4 4h7v7H4zM13 4h7v5h-7zM13 11h7v9h-7zM4 13h7v7H4z',
	evaluations: 'M4 20V4M4 20h16M8 16v-4M12 16V8M16 16v-6M20 16v-9',
	usage: 'M12 3a9 9 0 1 0 9 9h-9zM15 3.500A9 9 0 0 1 20.500 9H15z',
	journal: 'M6 3h9l4 4v14H6zM15 3v4h4M9 12h6M9 16h6',
	missions:
		'M6 3a2 2 0 1 0 0 4 2 2 0 0 0 0-4zm12 0a2 2 0 1 0 0 4 2 2 0 0 0 0-4zm-6 14a2 2 0 1 0 0 4 2 2 0 0 0 0-4zM6 7v2a3 3 0 0 0 3 3h6a3 3 0 0 0 3-3V7m-6 5v5',
	plug: 'M9 3v5M15 3v5M7 8h10v4a5 5 0 0 1-10 0zM12 17v4',
	price: 'M12 3v18M16 6.500c-1-1-2.400-1.500-4-1.500-2.300 0-4 1.200-4 3.200 0 4.600 8 2.600 8 7.200 0 2.100-1.800 3.600-4 3.600-1.700 0-3.200-.6-4.200-1.700',
	settings:
		'M4 6h9M17 6h3M15 4v4M4 12h3M11 12h9M9 10v4M4 18h11M19 18h1M17 16v4',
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
