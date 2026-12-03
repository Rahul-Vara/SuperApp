export function buildOpenApiSpec(serverUrl = 'http://localhost:4000') {
  return {
    openapi: '3.0.3',
    info: {
      title: 'AllinOne SuperApp Backend API',
      version: '2.0.0',
      description:
        'Modular monolith foundation API for AllinOne SuperApp. Supports 9-role RBAC, cookie + JWT authentication, One Super Search, 28 master categories, location zones, verified document uploads, notifications, and audit logging.',
    },
    servers: [
      { url: `${serverUrl}/api/v1`, description: 'Primary API v1 Base URL' },
      { url: '/api/v1', description: 'Same-origin relative server' },
    ],
    tags: [
      { name: 'Health', description: 'Database, Redis, and readiness probes' },
      { name: 'Auth', description: 'Registration, multi-role login, OTP, email verification, password reset & sessions' },
      { name: 'Users', description: 'User profiles, saved addresses & admin user moderation' },
      { name: 'Admin & RBAC', description: 'Multi-role assignments, RBAC matrix, coupons & audit trail' },
      { name: 'Categories', description: '28 master categories & 83 database-driven subcategories' },
      { name: 'Search', description: 'One Super Search: unified discovery, suggestions, trending & location sorting' },
      { name: 'Locations', description: 'Serviceable cities, zones, nearest lookup & Haversine radius checks' },
      { name: 'Uploads', description: 'Verified compliance/KYC & profile document uploads' },
      { name: 'Notifications', description: 'User inbox notifications & admin dispatch' },
      { name: 'Commerce', description: 'Vendors, products, services, orders, bookings, payments, wallet, membership & tracking' },
    ],
    components: {
      securitySchemes: {
        cookieAuth: {
          type: 'apiKey',
          in: 'cookie',
          name: 'superapp_access_token',
          description: 'httpOnly JWT cookie set by login/register endpoints',
        },
        bearerAuth: {
          type: 'http',
          scheme: 'bearer',
          bearerFormat: 'JWT',
        },
      },
      schemas: {
        ErrorResponse: {
          type: 'object',
          properties: {
            success: { type: 'boolean', example: false },
            statusCode: { type: 'integer', example: 400 },
            errorCode: { type: 'string', example: 'BAD_REQUEST' },
            path: { type: 'string' },
            requestId: { type: 'string', nullable: true },
            message: { oneOf: [{ type: 'string' }, { type: 'array', items: { type: 'string' } }] },
            timestamp: { type: 'string', format: 'date-time' },
          },
        },
        PaginationMeta: {
          type: 'object',
          properties: {
            page: { type: 'integer', example: 1 },
            limit: { type: 'integer', example: 20 },
            total: { type: 'integer', example: 42 },
            totalPages: { type: 'integer', example: 3 },
            hasNext: { type: 'boolean', example: true },
            hasPrevious: { type: 'boolean', example: false },
          },
        },
        LoginRequest: {
          type: 'object',
          required: ['email', 'password'],
          properties: {
            email: { type: 'string', format: 'email' },
            password: { type: 'string', minLength: 6 },
          },
        },
        RegisterCustomerRequest: {
          type: 'object',
          required: ['name', 'email', 'password'],
          properties: {
            name: { type: 'string', minLength: 2 },
            email: { type: 'string', format: 'email' },
            phone: { type: 'string' },
            password: { type: 'string', minLength: 8 },
            city: { type: 'string' },
          },
        },
        RegisterProviderRequest: {
          allOf: [
            { $ref: '#/components/schemas/RegisterCustomerRequest' },
            {
              type: 'object',
              required: ['providerRole'],
              properties: {
                providerRole: {
                  type: 'string',
                  enum: [
                    'SERVICE_PROVIDER',
                    'DELIVERY_PARTNER',
                    'RECRUITER',
                    'DOCTOR',
                    'FINANCIAL_SERVICE_PROVIDER',
                  ],
                },
                displayName: { type: 'string' },
                categorySlug: { type: 'string' },
                licenseNumber: { type: 'string' },
                headline: { type: 'string' },
                serviceRadiusKm: { type: 'number', minimum: 1 },
              },
            },
          ],
        },
        AssignRoleRequest: {
          type: 'object',
          required: ['userId', 'role'],
          properties: {
            userId: { type: 'string' },
            role: {
              type: 'string',
              enum: [
                'CUSTOMER',
                'VENDOR',
                'SERVICE_PROVIDER',
                'DELIVERY_PARTNER',
                'RECRUITER',
                'DOCTOR',
                'FINANCIAL_SERVICE_PROVIDER',
                'ADMIN',
                'SUPER_ADMIN',
              ],
            },
            isPrimary: { type: 'boolean' },
          },
        },
      },
    },
    paths: {
      '/health': {
        get: {
          tags: ['Health'],
          summary: 'Liveness & subsystem status',
          responses: { '200': { description: 'Healthy subsystem status' } },
        },
      },
      '/health/db': {
        get: {
          tags: ['Health'],
          summary: 'PostgreSQL readiness check',
          responses: { '200': { description: 'PostgreSQL connected' }, '503': { description: 'PostgreSQL offline' } },
        },
      },
      '/auth/register': {
        post: {
          tags: ['Auth'],
          summary: 'Register new customer account',
          requestBody: {
            required: true,
            content: { 'application/json': { schema: { $ref: '#/components/schemas/RegisterCustomerRequest' } } },
          },
          responses: { '201': { description: 'Session created and httpOnly cookies set' }, '409': { description: 'Email conflict' } },
        },
      },
      '/auth/vendor/register': {
        post: {
          tags: ['Auth'],
          summary: 'Register new merchant/vendor account',
          responses: { '201': { description: 'Vendor registered in PENDING status' } },
        },
      },
      '/auth/provider/register': {
        post: {
          tags: ['Auth'],
          summary: 'Register service provider, doctor, delivery partner, recruiter, or financial advisor',
          requestBody: {
            required: true,
            content: { 'application/json': { schema: { $ref: '#/components/schemas/RegisterProviderRequest' } } },
          },
          responses: { '201': { description: 'Provider profile created and session issued' } },
        },
      },
      '/auth/login': {
        post: {
          tags: ['Auth'],
          summary: 'Universal email + password login (multi-role aware)',
          requestBody: {
            required: true,
            content: { 'application/json': { schema: { $ref: '#/components/schemas/LoginRequest' } } },
          },
          responses: { '201': { description: 'Authenticated with httpOnly cookies' }, '401': { description: 'Invalid credentials' }, '429': { description: 'Rate limit exceeded' } },
        },
      },
      '/auth/super-admin/login': {
        post: {
          tags: ['Auth'],
          summary: 'Restricted Super Admin portal login',
          requestBody: {
            required: true,
            content: { 'application/json': { schema: { $ref: '#/components/schemas/LoginRequest' } } },
          },
          responses: { '201': { description: 'Super Admin authenticated' }, '403': { description: 'Role not permitted' } },
        },
      },
      '/auth/email/request-verification': {
        post: {
          tags: ['Auth'],
          summary: 'Request email verification OTP code',
          responses: { '201': { description: 'Verification OTP issued' } },
        },
      },
      '/auth/email/verify': {
        post: {
          tags: ['Auth'],
          summary: 'Verify email address using 6-digit OTP',
          responses: { '201': { description: 'Email verified successfully' } },
        },
      },
      '/auth/password/forgot': {
        post: {
          tags: ['Auth'],
          summary: 'Request password reset OTP token',
          responses: { '201': { description: 'Reset instructions processed' }, '429': { description: 'Rate limit exceeded' } },
        },
      },
      '/auth/password/reset': {
        post: {
          tags: ['Auth'],
          summary: 'Reset password using OTP & revoke all active sessions',
          responses: { '201': { description: 'Password reset and refresh tokens revoked' } },
        },
      },
      '/auth/otp/request': {
        post: {
          tags: ['Auth'],
          summary: 'Request 6-digit OTP for login or phone verification',
          responses: { '201': { description: 'OTP issued' } },
        },
      },
      '/auth/otp/verify': {
        post: {
          tags: ['Auth'],
          summary: 'Verify OTP code',
          responses: { '201': { description: 'OTP verified' } },
        },
      },
      '/auth/refresh': {
        post: {
          tags: ['Auth'],
          summary: 'Rotate refresh token and issue fresh session cookies',
          responses: { '201': { description: 'Session rotated' }, '401': { description: 'Invalid or revoked refresh token' } },
        },
      },
      '/auth/logout': {
        post: {
          tags: ['Auth'],
          summary: 'Revoke current refresh session & clear cookies',
          responses: { '201': { description: 'Session revoked' } },
        },
      },
      '/auth/logout-all': {
        post: {
          tags: ['Auth'],
          summary: 'Revoke all active refresh sessions and invalidate JWT tokenVersion',
          security: [{ cookieAuth: [] }, { bearerAuth: [] }],
          responses: { '201': { description: 'All sessions revoked' } },
        },
      },
      '/auth/password/change': {
        post: {
          tags: ['Auth'],
          summary: 'Rotate current/initial password, clear rotation flag & issue fresh session',
          security: [{ cookieAuth: [] }, { bearerAuth: [] }],
          responses: { '201': { description: 'Password rotated cleanly' } },
        },
      },
      '/auth/sessions': {
        get: {
          tags: ['Auth'],
          summary: 'List active sessions for current user',
          security: [{ cookieAuth: [] }, { bearerAuth: [] }],
          responses: { '200': { description: 'List of active sessions' } },
        },
      },
      '/auth/sessions/{id}': {
        delete: {
          tags: ['Auth'],
          summary: 'Revoke one specific session by ID',
          security: [{ cookieAuth: [] }, { bearerAuth: [] }],
          parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
          responses: { '200': { description: 'Session revoked' }, '403': { description: 'Not session owner' } },
        },
      },
      '/auth/me': {
        get: {
          tags: ['Auth'],
          summary: 'Get authenticated profile, roles, and resolved permissions',
          security: [{ cookieAuth: [] }, { bearerAuth: [] }],
          responses: { '200': { description: 'User summary & domain profiles' } },
        },
      },
      '/users': {
        get: {
          tags: ['Users'],
          summary: 'Paginated user list filterable by role, status, and search term (Admin)',
          security: [{ cookieAuth: [] }, { bearerAuth: [] }],
          parameters: [
            { name: 'page', in: 'query', schema: { type: 'integer', default: 1 } },
            { name: 'limit', in: 'query', schema: { type: 'integer', default: 20 } },
            { name: 'role', in: 'query', schema: { type: 'string' } },
            { name: 'isActive', in: 'query', schema: { type: 'boolean' } },
            { name: 'search', in: 'query', schema: { type: 'string' } },
          ],
          responses: { '200': { description: 'Paginated users' }, '403': { description: 'Forbidden' } },
        },
      },
      '/users/me': {
        get: {
          tags: ['Users'],
          summary: 'Get own user profile',
          security: [{ cookieAuth: [] }, { bearerAuth: [] }],
          responses: { '200': { description: 'User profile' } },
        },
        patch: {
          tags: ['Users'],
          summary: 'Update own profile & preferences',
          security: [{ cookieAuth: [] }, { bearerAuth: [] }],
          responses: { '200': { description: 'Profile updated' } },
        },
      },
      '/admin/rbac/roles': {
        get: {
          tags: ['Admin & RBAC'],
          summary: 'List all 9 seeded roles and granular permission sets',
          security: [{ cookieAuth: [] }, { bearerAuth: [] }],
          responses: { '200': { description: 'RBAC definitions returned' } },
        },
      },
      '/admin/rbac/assign': {
        post: {
          tags: ['Admin & RBAC'],
          summary: 'Assign additional or primary role to a user (Super Admin)',
          security: [{ cookieAuth: [] }, { bearerAuth: [] }],
          requestBody: {
            required: true,
            content: { 'application/json': { schema: { $ref: '#/components/schemas/AssignRoleRequest' } } },
          },
          responses: { '201': { description: 'Role assigned' } },
        },
        delete: {
          tags: ['Admin & RBAC'],
          summary: 'Revoke secondary role from a user (Super Admin)',
          security: [{ cookieAuth: [] }, { bearerAuth: [] }],
          responses: { '200': { description: 'Role revoked' } },
        },
      },
      '/admin/audit-logs': {
        get: {
          tags: ['Admin & RBAC'],
          summary: 'Paginated security audit trail',
          security: [{ cookieAuth: [] }, { bearerAuth: [] }],
          responses: { '200': { description: 'Audit logs with pagination metadata' } },
        },
      },
      '/admin/providers/{userId}/verify': {
        patch: {
          tags: ['Admin & RBAC'],
          summary: 'Approve or suspend regulated provider account after document verification',
          security: [{ cookieAuth: [] }, { bearerAuth: [] }],
          parameters: [{ name: 'userId', in: 'path', required: true, schema: { type: 'string' } }],
          responses: { '200': { description: 'Provider verification updated' }, '400': { description: 'Missing verified license/KYC docs' } },
        },
      },
      '/providers/me': {
        get: {
          tags: ['Admin & RBAC'],
          summary: 'Get provider onboarding status & required compliance document types',
          security: [{ cookieAuth: [] }, { bearerAuth: [] }],
          responses: { '200': { description: 'Onboarding status' } },
        },
      },
      '/providers/operations/dashboard': {
        get: {
          tags: ['Admin & RBAC'],
          summary: 'Protected operational endpoint requiring approved provider & verified KYC/license docs',
          security: [{ cookieAuth: [] }, { bearerAuth: [] }],
          responses: { '200': { description: 'Operational dashboard granted' }, '403': { description: 'Provider verification required' } },
        },
      },
      '/payments/intents': {
        post: {
          tags: ['Commerce'],
          summary: 'Create idempotent PENDING_GATEWAY intent using authoritative DB order/booking total (rejects COD)',
          security: [{ cookieAuth: [] }, { bearerAuth: [] }],
          responses: {
            '201': { description: 'Intent created' },
            '400': { description: 'COD or invalid request' },
            '403': { description: 'Ownership violation' },
            '409': { description: 'Duplicate active payment intent' },
          },
        },
      },
      '/payments/intents/{id}/cancel': {
        post: {
          tags: ['Commerce'],
          summary: 'Cancel an active PENDING_GATEWAY intent so customer can retry or switch payment method',
          security: [{ cookieAuth: [] }, { bearerAuth: [] }],
          parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
          responses: { '201': { description: 'Intent cancelled' }, '400': { description: 'Intent not cancellable' } },
        },
      },
      '/payments/{id}/refund': {
        post: {
          tags: ['Commerce'],
          summary: 'Refund a CAPTURED payment and record a REFUND ledger transaction (Admin)',
          security: [{ cookieAuth: [] }, { bearerAuth: [] }],
          parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
          responses: { '201': { description: 'Payment refunded' } },
        },
      },
      '/payments/webhooks/gateway': {
        post: {
          tags: ['Commerce'],
          summary: 'HMAC-SHA256 authenticated gateway payment webhook callback',
          responses: { '201': { description: 'Webhook processed' }, '401': { description: 'Invalid signature' } },
        },
      },
      '/products/{id}': {
        get: {
          tags: ['Commerce'],
          summary: 'Get approved active product details (404 when inactive or vendor suspended)',
          parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
          responses: { '200': { description: 'Product returned' }, '404': { description: 'Unavailable' } },
        },
      },
      '/services/{id}': {
        get: {
          tags: ['Commerce'],
          summary: 'Get approved active service offering details (404 when inactive or vendor suspended)',
          parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
          responses: { '200': { description: 'Service returned' }, '404': { description: 'Unavailable' } },
        },
      },
      '/orders': {
        get: {
          tags: ['Commerce'],
          summary: 'Paginated order list scoped by role (Customer, Vendor, Admin)',
          security: [{ cookieAuth: [] }, { bearerAuth: [] }],
          parameters: [
            { name: 'page', in: 'query', schema: { type: 'integer' } },
            { name: 'limit', in: 'query', schema: { type: 'integer' } },
          ],
          responses: { '200': { description: 'Paginated orders' } },
        },
      },
      '/orders/{id}/cancel': {
        post: {
          tags: ['Commerce'],
          summary: 'Cancel own PENDING/CONFIRMED order, restore stock & coupon count, and refund captured payment',
          security: [{ cookieAuth: [] }, { bearerAuth: [] }],
          parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
          responses: { '201': { description: 'Order cancelled' }, '403': { description: 'Ownership violation' } },
        },
      },
      '/orders/bookings': {
        get: {
          tags: ['Commerce'],
          summary: 'Paginated service bookings scoped by role (Customer, Vendor, Admin)',
          security: [{ cookieAuth: [] }, { bearerAuth: [] }],
          responses: { '200': { description: 'Paginated bookings' } },
        },
        post: {
          tags: ['Commerce'],
          summary: 'Create booking slot (future, <= 365 days, 06:00-22:00 IST, non-overlapping)',
          security: [{ cookieAuth: [] }, { bearerAuth: [] }],
          responses: { '201': { description: 'Booking created' }, '409': { description: 'Time slot conflict' } },
        },
      },
      '/orders/bookings/{id}/status': {
        patch: {
          tags: ['Commerce'],
          summary: 'Transition booking status (Vendor/Admin accept, complete, or cancel)',
          security: [{ cookieAuth: [] }, { bearerAuth: [] }],
          parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
          responses: { '200': { description: 'Booking updated' } },
        },
      },
      '/orders/bookings/{id}/cancel': {
        post: {
          tags: ['Commerce'],
          summary: 'Customer cancel scheduled or confirmed booking',
          security: [{ cookieAuth: [] }, { bearerAuth: [] }],
          parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
          responses: { '201': { description: 'Booking cancelled' } },
        },
      },
      '/locations': {
        get: {
          tags: ['Locations'],
          summary: 'List serviceable city & zone definitions',
          responses: { '200': { description: 'Zones returned' } },
        },
        post: {
          tags: ['Locations'],
          summary: 'Create or update a serviceable zone (Admin)',
          security: [{ cookieAuth: [] }, { bearerAuth: [] }],
          responses: { '201': { description: 'Zone upserted' } },
        },
      },
      '/locations/nearest': {
        get: {
          tags: ['Locations'],
          summary: 'Find nearest serviceable zone using Haversine distance',
          parameters: [
            { name: 'lat', in: 'query', required: true, schema: { type: 'number' } },
            { name: 'lng', in: 'query', required: true, schema: { type: 'number' } },
          ],
          responses: { '200': { description: 'Nearest zone and radius check' } },
        },
      },
      '/locations/check': {
        get: {
          tags: ['Locations'],
          summary: 'Check serviceability by city name or lat/lng coordinates',
          responses: { '200': { description: 'Serviceability boolean & matched zone' } },
        },
      },
      '/uploads/documents': {
        post: {
          tags: ['Uploads'],
          summary: 'Upload verified PDF/PNG/JPEG/WEBP document (max 5 MB, magic-byte validated)',
          security: [{ cookieAuth: [] }, { bearerAuth: [] }],
          requestBody: {
            required: true,
            content: {
              'multipart/form-data': {
                schema: {
                  type: 'object',
                  required: ['file'],
                  properties: {
                    file: { type: 'string', format: 'binary' },
                    documentType: { type: 'string' },
                    vendorId: { type: 'string' },
                  },
                },
              },
            },
          },
          responses: { '201': { description: 'Document stored and SHA-256 recorded' }, '400': { description: 'Rejected MIME or malformed file' } },
        },
      },
      '/uploads/documents/me': {
        get: {
          tags: ['Uploads'],
          summary: 'List own uploaded documents',
          security: [{ cookieAuth: [] }, { bearerAuth: [] }],
          responses: { '200': { description: 'Paginated uploaded documents' } },
        },
      },
      '/uploads/documents/{id}': {
        get: {
          tags: ['Uploads'],
          summary: 'Inspect uploaded document metadata (owner or admin only)',
          security: [{ cookieAuth: [] }, { bearerAuth: [] }],
          parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
          responses: { '200': { description: 'Document record' }, '403': { description: 'Forbidden' } },
        },
      },
      '/uploads/documents/{id}/download': {
        get: {
          tags: ['Uploads'],
          summary: 'Private authenticated download stream of verified/clean document binary',
          security: [{ cookieAuth: [] }, { bearerAuth: [] }],
          parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
          responses: { '200': { description: 'Private binary stream' }, '403': { description: 'Forbidden or quarantined' } },
        },
      },
      '/uploads/documents/{id}/verify': {
        patch: {
          tags: ['Uploads'],
          summary: 'Verify or reject an uploaded compliance document (Admin)',
          security: [{ cookieAuth: [] }, { bearerAuth: [] }],
          parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
          responses: { '200': { description: 'Verification status updated' } },
        },
      },
      '/notifications/me': {
        get: {
          tags: ['Notifications'],
          summary: 'List paginated inbox notifications for current user',
          security: [{ cookieAuth: [] }, { bearerAuth: [] }],
          responses: { '200': { description: 'Paginated notifications' } },
        },
      },
      '/notifications/me/read-all': {
        patch: {
          tags: ['Notifications'],
          summary: 'Mark all unread notifications read for current user',
          security: [{ cookieAuth: [] }, { bearerAuth: [] }],
          responses: { '200': { description: 'Notifications updated' } },
        },
      },
      '/categories': {
        get: {
          tags: ['Categories'],
          summary: 'Hierarchical category tree or flat list (28 master categories, 83 subcategories)',
          parameters: [{ name: 'tree', in: 'query', schema: { type: 'string', enum: ['true', 'false'] } }],
          responses: { '200': { description: 'Categories returned' } },
        },
      },
      '/search': {
        get: {
          tags: ['Search'],
          summary: 'Unified One Super Search across all categories & providers',
          parameters: [
            { name: 'q', in: 'query', schema: { type: 'string' } },
            { name: 'category', in: 'query', schema: { type: 'string' } },
            { name: 'city', in: 'query', schema: { type: 'string' } },
            { name: 'lat', in: 'query', schema: { type: 'number' } },
            { name: 'lng', in: 'query', schema: { type: 'number' } },
            { name: 'page', in: 'query', schema: { type: 'integer' } },
            { name: 'limit', in: 'query', schema: { type: 'integer' } },
          ],
          responses: { '200': { description: 'Ranked paginated results & facets' } },
        },
      },
      '/search/suggest': {
        get: {
          tags: ['Search'],
          summary: 'Prefix & 3-letter autocomplete suggestions',
          responses: { '200': { description: 'Suggestions list' } },
        },
      },
      '/docs/openapi.json': {
        get: {
          tags: ['Health'],
          summary: 'Machine-readable OpenAPI 3.0.3 JSON specification',
          responses: { '200': { description: 'OpenAPI JSON document' } },
        },
      },
    },
  };
}

