// PM2 configuration for retrolist.svenvowe.de. Deployed by the deploy script.
// Only errors are logged. Output goes to /dev/null.
const logs = '/home/deployer/deployments/logs';

module.exports = {
	apps: [
		{
			name: 'retrolist.svenvowe.de',
			cwd: '/home/deployer/deployments/retrolist.svenvowe.de',
			script: 'prodServer.ts',
			interpreter: '/home/deployer/.local/share/fnm/aliases/default/bin/node',
			// tsm runs the TypeScript start file. --no-warnings hides the loader warning.
			node_args: '--no-warnings --enable-source-maps --loader tsm',
			exec_mode: 'fork',
			instances: 1,
			watch: false,
			autorestart: true,
			min_uptime: '10s',
			max_restarts: 10,
			restart_delay: 2000,
			max_memory_restart: '1G',
			env: {
				NODE_ENV: 'production',
				PORT: 3002,
				// The deploy script sets this value from the local environment.
				ADMIN_USER_EMAIL: process.env.ADMIN_USER_EMAIL
			},
			merge_logs: true,
			out_file: '/dev/null',
			error_file: `${logs}/retrolist.svenvowe.de.error.log`,
			log_date_format: 'YYYY-MM-DD HH:mm:ss'
		}
	]
};
