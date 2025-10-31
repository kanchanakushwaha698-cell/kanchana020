// Server bootstrap: load env, connect MySQL DB, start Express app, and add diagnostics
const path = require('path');
// Load environment variables from ../.env if present
try {
	require('dotenv').config({ path: path.join(__dirname, '..', '.env') });
} catch (_) {
	// dotenv is optional; ignore if not installed
}

const { createServer } = require('http');
const { Server } = require('socket.io');
const app = require('./app');
const SocketHandler = require('./websocket/socketHandler');
const { initDatabase } = require('./models');

// Provide sensible defaults in development if env vars are missing
if (!process.env.JWT_SECRET) process.env.JWT_SECRET = 'dev-secret-change-me';

// Auto port selection: try ports 4000, 4001, 4002, etc.
const DEFAULT_PORTS = [4000, 4001, 4002, 4003, 4004];
let PORT = parseInt(process.env.PORT, 10) || DEFAULT_PORTS[0];

// Basic process-level diagnostics (do not hard-exit on first error to allow debugging)
process.on('unhandledRejection', (reason, promise) => {
	console.error('[unhandledRejection]', reason);
});

process.on('uncaughtException', (err) => {
	console.error('[uncaughtException]', err);
});

let server;
let io;
let socketHandler;

// Function to check if port is available
function isPortAvailable(port) {
	return new Promise((resolve) => {
		const testServer = require('net').createServer();
		testServer.once('error', (err) => {
			if (err.code === 'EADDRINUSE') {
				resolve(false);
			} else {
				resolve(false);
			}
		});
		testServer.once('listening', () => {
			testServer.close();
			resolve(true);
		});
		testServer.listen(port);
	});
}

// Function to find available port
async function findAvailablePort(preferredPort) {
	// First try the preferred port
	if (await isPortAvailable(preferredPort)) {
		return preferredPort;
	}
	
	console.log(`⚠️  Port ${preferredPort} is busy, trying alternative ports...`);
	
	// Try default ports list
	for (const port of DEFAULT_PORTS) {
		if (port === preferredPort) continue; // Already tried
		if (await isPortAvailable(port)) {
			console.log(`✅ Found available port: ${port}`);
			return port;
		}
	}
	
	// If all default ports are busy, try random ports
	for (let i = 0; i < 10; i++) {
		const randomPort = 4000 + Math.floor(Math.random() * 100);
		if (await isPortAvailable(randomPort)) {
			console.log(`✅ Found available port: ${randomPort}`);
			return randomPort;
		}
	}
	
	throw new Error('Could not find an available port');
}

async function start() {
	// Find available port
	try {
		PORT = await findAvailablePort(PORT);
		console.log(`🔍 Selected port: ${PORT}`);
	} catch (err) {
		console.error('❌ Failed to find available port:', err.message);
		process.exit(1);
	}
	
	// Initialize database
	try {
		await initDatabase();
		console.log('✅ Database initialized successfully');
	} catch (err) {
		console.error('❌ Database initialization failed:', err.message);
		console.warn('Continuing without DB connection. Some routes may fail.');
	}

	// Create HTTP server and integrate Socket.IO
	const httpServer = createServer(app);
	
	// Setup Socket.IO with CORS
	io = new Server(httpServer, {
		cors: {
			origin: process.env.NODE_ENV === 'production'
				? ['https://yourdomain.com'] // Replace with actual frontend domain
				: ['http://localhost:3000', 'http://127.0.0.1:3000', 'http://localhost:4001', 'http://127.0.0.1:4001'],
			credentials: true,
			methods: ['GET', 'POST']
		},
		transports: ['websocket', 'polling']
	});

	// Initialize WebSocket handler
	socketHandler = new SocketHandler(io);
	console.log('✅ WebSocket handler initialized');

	// Make io available to routes
	app.set('io', io);
	app.use((req, res, next) => {
		req.io = io;
		next();
	});
	console.log('✅ Socket.IO attached to Express app');

	// Start the HTTP server with Socket.IO
	server = httpServer.listen(PORT, () => {
		console.log(`🚀 Server with WebSocket support listening on http://localhost:${PORT}`);
		console.log(`📡 WebSocket server ready for real-time admin dashboard`);
	});

	// Graceful shutdown on SIGTERM/SIGINT
	const shutdown = (signal) => () => {
		console.log(`Received ${signal}. Closing server...`);
		
		// Close Socket.IO connections
		if (io) {
			console.log('Closing WebSocket connections...');
			io.close();
		}
		
		if (server) {
			server.close(async () => {
				console.log('HTTP server closed');
				// Close MySQL connection if connected
				try {
					const { sequelize } = require('./models');
					if (sequelize) {
						await sequelize.close();
						console.log('MySQL connection closed');
					}
				} catch (err) {
					console.error('Error closing MySQL connection:', err);
				}
				process.exit(0);
			});
		} else {
			process.exit(0);
		}
	};

	process.on('SIGTERM', shutdown('SIGTERM'));
	process.on('SIGINT', shutdown('SIGINT'));
}

start();

module.exports = { start };
