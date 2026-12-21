import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import request from 'supertest';
import { AppModule } from '../src/app.module';

describe('ProjectX Demo 1 API (e2e)', () => {
  let app: INestApplication;

  beforeAll(async () => {
    process.env.PGLITE_DATA_DIR = 'memory://';
    process.env.NODE_ENV = 'test';

    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    app.setGlobalPrefix('api/v1');
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        transform: true,
        forbidNonWhitelisted: true,
      }),
    );
    await app.init();
  });

  afterAll(async () => {
    if (app) {
      await app.close();
    }
  });

  it('health endpoint returns ok', async () => {
    const res = await request(app.getHttpServer()).get('/api/v1/health').expect(200);
    expect(res.body.status).toBe('ok');
  });

  it('executes full Demo 1 user journey: auth, onboarding, profiles, networking, listing, enquiry, and chat', async () => {
    const server = app.getHttpServer();

    // 1. Register new founder account
    const regRes = await request(server)
      .post('/api/v1/auth/register')
      .send({
        fullName: 'Senthil Kumar',
        email: 'senthil@salemcastings.in',
        phone: '+919842511122',
        password: 'Password123',
      })
      .expect(201);

    expect(regRes.body.accessToken).toBeDefined();
    expect(regRes.body.devOtp).toHaveLength(6);
    const senthilToken = regRes.body.accessToken as string;
    const senthilId = regRes.body.user.id as string;

    // 2. Verify OTP
    const verifyRes = await request(server)
      .post('/api/v1/auth/verify-otp')
      .send({
        identifier: 'senthil@salemcastings.in',
        otp: regRes.body.devOtp,
      })
      .expect(201);
    expect(verifyRes.body.user.isEmailVerified).toBe(true);

    // 3. Complete onboarding
    const onboardRes = await request(server)
      .put('/api/v1/users/onboarding')
      .set('Authorization', `Bearer ${senthilToken}`)
      .send({
        roles: ['Manufacturer', 'Supplier'],
        industry: 'Industrial Machinery & Auto',
        primaryLocation: 'Salem, Tamil Nadu',
        businessStage: 'Growing',
        interests: ['OEM Partnerships', 'Export Markets'],
      })
      .expect(200);
    expect(onboardRes.body.user.onboardingCompleted).toBe(true);

    // 4. Update personal profile & create company profile
    await request(server)
      .put('/api/v1/users/profile')
      .set('Authorization', `Bearer ${senthilToken}`)
      .send({
        headline: 'Founder at Salem Castings',
        skills: ['Ductile Iron Casting', 'CNC Finishing'],
        experienceYears: 8,
        about: 'Manufacturing precision castings in Salem for EV & pump OEMs.',
      })
      .expect(200);

    const compRes = await request(server)
      .put('/api/v1/businesses/my-company')
      .set('Authorization', `Bearer ${senthilToken}`)
      .send({
        companyName: 'Salem Precision Castings',
        description: 'High-grade ductile iron and aluminium sand castings.',
        industry: 'Industrial Machinery & Auto',
        category: 'Foundry & Castings',
        location: 'Salem, Tamil Nadu',
        gstin: '33AAACS7788K1Z4',
        manufacturingCapabilities: '400 tonnes/month induction furnace capacity',
      })
      .expect(200);
    expect(compRes.body.profileCompletion.percentage).toBe(100);

    // 5. Login as seeded user Aravindhan
    const aravindLogin = await request(server)
      .post('/api/v1/auth/login')
      .send({
        identifier: 'aravind@kovaitextiles.in',
        password: 'Demo@1234',
      })
      .expect(201);
    const aravindToken = aravindLogin.body.accessToken as string;
    const aravindId = aravindLogin.body.user.id as string;

    // 6. Personalized home dashboard & search
    const homeRes = await request(server)
      .get('/api/v1/discovery/home')
      .set('Authorization', `Bearer ${senthilToken}`)
      .expect(200);
    expect(homeRes.body.featuredBusinesses.length).toBeGreaterThan(0);
    expect(homeRes.body.recentListings.length).toBeGreaterThan(0);

    const searchRes = await request(server)
      .get('/api/v1/discovery/search?q=Coimbatore')
      .set('Authorization', `Bearer ${senthilToken}`)
      .expect(200);
    expect(searchRes.body.businesses.length).toBeGreaterThan(0);

    // 7. Senthil sends connection request to Aravindhan, Aravindhan accepts
    const connReqRes = await request(server)
      .post('/api/v1/connections/request')
      .set('Authorization', `Bearer ${senthilToken}`)
      .send({
        recipientId: aravindId,
        note: 'Hi Aravindhan, we supply machined castings for textile looms.',
      })
      .expect(201);

    await request(server)
      .post(`/api/v1/connections/${connReqRes.body.id}/accept`)
      .set('Authorization', `Bearer ${aravindToken}`)
      .expect(201);

    const netRes = await request(server)
      .get('/api/v1/connections')
      .set('Authorization', `Bearer ${senthilToken}`)
      .expect(200);
    expect(netRes.body.accepted.some((c: { peer: { user: { id: string } } }) => c.peer.user.id === aravindId)).toBe(true);

    // 8. Senthil creates a B2B listing, Aravindhan sends an enquiry, Senthil responds
    const listingRes = await request(server)
      .post('/api/v1/listings')
      .set('Authorization', `Bearer ${senthilToken}`)
      .send({
        title: 'SG Iron Textile Loom Side Frames',
        description: 'Vibration-damped SG iron castings for high-speed airjet looms.',
        category: 'Industrial Machinery & Auto',
        listingType: 'product',
        priceMin: 1850,
        priceMax: 2400,
        unit: 'piece',
        moq: '50 pieces',
        exportAvailable: true,
      })
      .expect(201);

    const enquiryRes = await request(server)
      .post('/api/v1/enquiries')
      .set('Authorization', `Bearer ${aravindToken}`)
      .send({
        listingId: listingRes.body.id,
        subject: 'Quote for 120 SG Iron Loom Side Frames',
        message: 'Please quote Coimbatore delivery timeline and per-piece rate.',
        requiredQuantity: '120 pieces',
        deliveryLocation: 'Coimbatore, Tamil Nadu',
      })
      .expect(201);
    expect(enquiryRes.body.status).toBe('pending');

    const updatedEnquiry = await request(server)
      .patch(`/api/v1/enquiries/${enquiryRes.body.id}/status`)
      .set('Authorization', `Bearer ${senthilToken}`)
      .send({
        status: 'responded',
        sellerReply: 'INR 1,980/piece ex-Salem, 14-day dispatch.',
      })
      .expect(200);
    expect(updatedEnquiry.body.status).toBe('responded');

    // 9. Messaging between Aravindhan and Senthil
    const convRes = await request(server)
      .post('/api/v1/messages/conversations')
      .set('Authorization', `Bearer ${aravindToken}`)
      .send({ peerUserId: senthilId })
      .expect(201);

    await request(server)
      .post(`/api/v1/messages/conversations/${convRes.body.id}`)
      .set('Authorization', `Bearer ${aravindToken}`)
      .send({ body: 'Thanks for the quick quote, Senthil!' })
      .expect(201);

    // Contact details sharing must be blocked in chat
    await request(server)
      .post(`/api/v1/messages/conversations/${convRes.body.id}`)
      .set('Authorization', `Bearer ${aravindToken}`)
      .send({ body: 'Call me on 9876543210' })
      .expect(400);

    await request(server)
      .post(`/api/v1/messages/conversations/${convRes.body.id}`)
      .set('Authorization', `Bearer ${aravindToken}`)
      .send({ body: 'Reach me at private@gmail.com' })
      .expect(400);

    // Notifications persisted in DB for connection request & enquiry
    const notifRes = await request(server)
      .get('/api/v1/notifications')
      .set('Authorization', `Bearer ${aravindToken}`)
      .expect(200);
    expect(notifRes.body.items.length).toBeGreaterThan(0);

    await request(server)
      .post('/api/v1/notifications/read-all')
      .set('Authorization', `Bearer ${aravindToken}`)
      .expect(201);

    const notifAfterRead = await request(server)
      .get('/api/v1/notifications')
      .set('Authorization', `Bearer ${aravindToken}`)
      .expect(200);
    expect(notifAfterRead.body.unreadCount).toBe(0);

    // Register & remove FCM device push token
    const tokenRes = await request(server)
      .post('/api/v1/notifications/device-token')
      .set('Authorization', `Bearer ${aravindToken}`)
      .send({ token: 'fcm-test-device-token-123', platform: 'android' })
      .expect(201);
    expect(tokenRes.body.token).toBe('fcm-test-device-token-123');

    await request(server)
      .delete('/api/v1/notifications/device-token')
      .set('Authorization', `Bearer ${aravindToken}`)
      .send({ token: 'fcm-test-device-token-123', platform: 'android' })
      .expect(200);

    // Upload image via base64 and attach to personal profile
    const onePixelPngBase64 =
      'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=';
    const uploadRes = await request(server)
      .post('/api/v1/uploads/image/base64')
      .set('Authorization', `Bearer ${aravindToken}`)
      .send({
        base64Data: onePixelPngBase64,
        fileName: 'avatar.png',
        folder: 'avatars',
      })
      .expect(201);
    expect(uploadRes.body.url).toContain('/uploads/avatars/');

    const updatedAvatar = await request(server)
      .put('/api/v1/users/profile')
      .set('Authorization', `Bearer ${aravindToken}`)
      .send({ avatarUrl: uploadRes.body.url })
      .expect(200);
    expect(updatedAvatar.body.personalProfile.avatarUrl).toBe(uploadRes.body.url);

    const msgsRes = await request(server)
      .get(`/api/v1/messages/conversations/${convRes.body.id}`)
      .set('Authorization', `Bearer ${senthilToken}`)
      .expect(200);
    expect(msgsRes.body.messages.some((m: { body: string }) => m.body.includes('quick quote'))).toBe(true);
  });

  it('supports passwordless Email OTP login flow', async () => {
    const server = app.getHttpServer();

    const sendRes = await request(server)
      .post('/api/v1/auth/email-otp/send')
      .send({
        email: 'otpfunder@trichytools.in',
        fullName: 'Bala Murugan',
      })
      .expect(201);

    expect(sendRes.body.devOtp).toHaveLength(6);

    const verifyRes = await request(server)
      .post('/api/v1/auth/email-otp/verify')
      .send({
        email: 'otpfunder@trichytools.in',
        otp: sendRes.body.devOtp,
        fullName: 'Bala Murugan',
      })
      .expect(201);

    expect(verifyRes.body.accessToken).toBeDefined();
    expect(verifyRes.body.user.isEmailVerified).toBe(true);
    expect(verifyRes.body.personalProfile.fullName).toBe('Bala Murugan');
  });

  it('creates account via register-with-otp only after valid email OTP', async () => {
    const server = app.getHttpServer();

    const sendRes = await request(server)
      .post('/api/v1/auth/register-otp/send')
      .send({ email: 'verifiedfounder@hosurtech.in' })
      .expect(201);

    expect(sendRes.body.devOtp).toHaveLength(6);

    // Wrong OTP must reject and NOT create the account
    await request(server)
      .post('/api/v1/auth/register-with-otp')
      .send({
        fullName: 'Deepa Raj',
        email: 'verifiedfounder@hosurtech.in',
        password: 'StrongPassword@99',
        otp: '000000',
      })
      .expect(401);

    // Correct OTP creates the verified account
    const regRes = await request(server)
      .post('/api/v1/auth/register-with-otp')
      .send({
        fullName: 'Deepa Raj',
        email: 'verifiedfounder@hosurtech.in',
        password: 'StrongPassword@99',
        otp: sendRes.body.devOtp,
      })
      .expect(201);

    expect(regRes.body.accessToken).toBeDefined();
    expect(regRes.body.user.isEmailVerified).toBe(true);
    expect(regRes.body.personalProfile.fullName).toBe('Deepa Raj');
  });

  it('creates account automatically after email verification link is clicked', async () => {
    const server = app.getHttpServer();

    await request(server)
      .post('/api/v1/auth/register-link/send')
      .send({
        fullName: 'Kavin Kumar',
        email: 'kavin@erodeexports.in',
        password: 'StrongPassword@88',
      })
      .expect(201);

    // Before clicking link: verified must be false
    const beforeClick = await request(server)
      .post('/api/v1/auth/register-link/check')
      .send({
        email: 'kavin@erodeexports.in',
        password: 'StrongPassword@88',
      })
      .expect(201);
    expect(beforeClick.body.verified).toBe(false);

    // Simulate user clicking verification link in email -> shows success HTML
    const htmlRes = await request(server)
      .get('/api/v1/auth/email-verified?email=kavin@erodeexports.in')
      .expect(200);
    expect(htmlRes.text).toContain('Email Verified Successfully');

    // Polling check now finalizes and returns JWT + verified user
    const afterClick = await request(server)
      .post('/api/v1/auth/register-link/check')
      .send({
        email: 'kavin@erodeexports.in',
        password: 'StrongPassword@88',
      })
      .expect(201);
    expect(afterClick.body.verified).toBe(true);
    expect(afterClick.body.accessToken).toBeDefined();
    expect(afterClick.body.user.isEmailVerified).toBe(true);
    expect(afterClick.body.personalProfile.fullName).toBe('Kavin Kumar');
  });
});
