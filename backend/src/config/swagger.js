import swaggerJsdoc from 'swagger-jsdoc';
import { env } from './env.js';

const options = {
  definition: {
    openapi: '3.0.3',
    info: {
      title: 'Blupant Healthcare Assistance Marketplace API',
      version: '1.0.0',
      description:
        'Versioned REST API for Blupant (Customer, Provider, Vendor, Payments, Ledger, CRM Support, and Demo Controls).',
    },
    servers: [
      {
        url: `${env.appUrl}/api/v1`,
        description: 'Proxied via Nginx (default)',
      },
      {
        url: `http://localhost:${env.backendPort}/api/v1`,
        description: 'Direct Express backend',
      },
    ],
    components: {
      securitySchemes: {
        bearerAuth: {
          type: 'http',
          scheme: 'bearer',
          bearerFormat: 'JWT',
        },
      },
    },
    security: [{ bearerAuth: [] }],
  },
  apis: ['./src/routes/*.js'],
};

export const swaggerSpec = swaggerJsdoc(options);

