/**
 * Comprehensive Automated Test Suite for AI Club Achievements API
 * Validates Public Endpoints, Search, Filters, Sorting, Pagination,
 * Idempotency, and Admin Protected Endpoints (Role & JWT)
 */
const http = require('http');
const jwt = require('jsonwebtoken');
const mongoose = require('mongoose');

const SEEDED = require('./src/seed/achievements').length;
const TEST_PORT = 5003;
process.env.JWT_SECRET = process.env.JWT_SECRET || 'test-only-secret';
const JWT_SECRET = process.env.JWT_SECRET;

function makeRequest(path, method = 'GET', body = null, token = null) {
  return new Promise((resolve, reject) => {
    const dataString = body ? JSON.stringify(body) : '';
    const headers = {
      'Content-Type': 'application/json',
    };
    if (dataString) {
      headers['Content-Length'] = Buffer.byteLength(dataString);
    }
    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
    }

    const req = http.request(
      {
        hostname: '127.0.0.1',
        port: TEST_PORT,
        path,
        method,
        headers,
      },
      (res) => {
        let raw = '';
        res.on('data', (c) => (raw += c));
        res.on('end', () => {
          try {
            resolve({ status: res.statusCode, body: JSON.parse(raw) });
          } catch {
            resolve({ status: res.statusCode, raw });
          }
        });
      }
    );

    req.on('error', reject);
    if (dataString) req.write(dataString);
    req.end();
  });
}

async function runAchievementsTestSuite() {
  console.log('===========================================================');
  console.log('🧪 RUNNING AI CLUB ACHIEVEMENTS API COMPREHENSIVE TEST SUITE');
  console.log('===========================================================');

  const Achievement = require('./src/models/Achievement');
  const User = require('./src/models/User');
  const achievementsData = require('./src/seed/achievements');

  // In-memory data store for testing
  let memoryStore = achievementsData.map((a) => {
    const doc = {
      ...a,
      _id: new mongoose.Types.ObjectId(),
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    return {
      ...doc,
      toObject: function () {
        return { ...this };
      },
      toJSON: function () {
        const obj = { ...this };
        if (obj.id === undefined && obj._id) obj.id = obj._id.toString();
        delete obj.__v;
        return obj;
      },
      save: function () {
        this.updatedAt = new Date();
        return Promise.resolve(this);
      },
    };
  });

  // Mock Mongoose methods
  Achievement.countDocuments = function (query = {}) {
    let list = [...memoryStore];
    if (query.category) {
      const reg = query.category.$regex;
      list = list.filter((a) => reg.test(a.category));
    }
    if (query.year !== undefined) {
      list = list.filter((a) => a.year === query.year);
    }
    if (query.featured !== undefined) {
      list = list.filter((a) => a.featured === query.featured);
    }
    if (query.$or) {
      list = list.filter((a) => {
        return query.$or.some((condition) => {
          const field = Object.keys(condition)[0];
          const val = a[field] || '';
          return condition[field].test(val);
        });
      });
    }
    return Promise.resolve(list.length);
  };

  Achievement.find = function (query = {}) {
    let list = [...memoryStore];

    if (query.category) {
      const reg = query.category.$regex;
      list = list.filter((a) => reg.test(a.category));
    }
    if (query.year !== undefined) {
      list = list.filter((a) => a.year === query.year);
    }
    if (query.featured !== undefined) {
      list = list.filter((a) => a.featured === query.featured);
    }
    if (query.$or) {
      list = list.filter((a) => {
        return query.$or.some((condition) => {
          const field = Object.keys(condition)[0];
          const val = a[field] || '';
          return condition[field].test(val);
        });
      });
    }

    const chain = {
      sort: function (sortObj) {
        if (sortObj) {
          if (sortObj.title === 1) {
            list.sort((a, b) => a.title.localeCompare(b.title));
          } else if (sortObj.title === -1) {
            list.sort((a, b) => b.title.localeCompare(a.title));
          } else if (sortObj.featured === -1) {
            list.sort((a, b) => (b.featured ? 1 : 0) - (a.featured ? 1 : 0));
          } else if (sortObj.year === 1) {
            list.sort((a, b) => a.year - b.year);
          } else if (sortObj.year === -1) {
            list.sort((a, b) => b.year - a.year);
          }
        }
        return chain;
      },
      skip: function (num) {
        list = list.slice(num);
        return chain;
      },
      limit: function (num) {
        if (num > 0) list = list.slice(0, num);
        return chain;
      },
      then: function (resolve) {
        return Promise.resolve(list).then(resolve);
      },
    };
    return chain;
  };

  Achievement.findOne = function (query = {}) {
    if (query.$or) {
      const match = memoryStore.find((a) =>
        query.$or.some((cond) => (cond.id && a.id === cond.id) || (cond.title && a.title === cond.title))
      );
      return Promise.resolve(match || null);
    }
    if (query.id !== undefined) {
      const found = memoryStore.find((a) => a.id === query.id);
      return Promise.resolve(found || null);
    }
    return Promise.resolve(memoryStore[0] || null);
  };

  Achievement.findById = function (id) {
    const found = memoryStore.find((a) => a._id && a._id.toString() === id.toString());
    return Promise.resolve(found || null);
  };

  Achievement.create = function (data) {
    const newDoc = {
      ...data,
      _id: new mongoose.Types.ObjectId(),
      createdAt: new Date(),
      updatedAt: new Date(),
      toObject: function () {
        return { ...this };
      },
      toJSON: function () {
        const obj = { ...this };
        if (obj.id === undefined && obj._id) obj.id = obj._id.toString();
        delete obj.__v;
        return obj;
      },
      save: function () {
        this.updatedAt = new Date();
        return Promise.resolve(this);
      },
    };
    memoryStore.push(newDoc);
    return Promise.resolve(newDoc);
  };

  Achievement.deleteOne = function (query) {
    if (query._id) {
      const idx = memoryStore.findIndex((a) => a._id.toString() === query._id.toString());
      if (idx !== -1) memoryStore.splice(idx, 1);
    }
    return Promise.resolve({ deletedCount: 1 });
  };

  Achievement.updateOne = function (filter, update) {
    const found = memoryStore.find((a) => filter._id && a._id.toString() === filter._id.toString());
    if (found && update.$set) {
      Object.assign(found, update.$set);
    }
    return Promise.resolve({ modifiedCount: 1 });
  };

  // Setup Users for Auth Middleware
  const adminId = new mongoose.Types.ObjectId();
  const studentId = new mongoose.Types.ObjectId();

  User.findById = function (id) {
    const idStr = id.toString();
    const chain = {
      select: function () {
        if (idStr === adminId.toString()) {
          return Promise.resolve({
            _id: adminId,
            name: 'Admin Tester',
            email: 'admin@ai-lab.siet.ac.in',
            role: 'admin',
            isActive: true,
          });
        }
        if (idStr === studentId.toString()) {
          return Promise.resolve({
            _id: studentId,
            name: 'Student Member',
            email: 'member@ai-lab.siet.ac.in',
            role: 'member',
            isActive: true,
          });
        }
        return Promise.resolve(null);
      },
    };
    return chain;
  };

  const adminToken = jwt.sign({ userId: adminId.toString() }, JWT_SECRET, { expiresIn: '1h' });
  const studentToken = jwt.sign({ userId: studentId.toString() }, JWT_SECRET, { expiresIn: '1h' });

  // Start Express Test Server
  const app = require('./src/app');
  const server = app.listen(TEST_PORT);

  await new Promise((resolve) => setTimeout(resolve, 200));

  let passed = 0;
  let failed = 0;

  function assert(condition, message) {
    if (condition) {
      console.log(`  ✅ PASS: ${message}`);
      passed++;
    } else {
      console.error(`  ❌ FAIL: ${message}`);
      failed++;
    }
  }

  try {
    // Test 1: Health check
    const health = await makeRequest('/api/health');
    assert(health.status === 200 && health.body.success === true, 'GET /api/health returns 200 OK');

    // Test 2: Public GET all achievements
    const all = await makeRequest('/api/v1/achievements?limit=50');
    assert(all.status === 200, 'GET /api/v1/achievements returns 200');
    assert(all.body.success === true, 'Response contains success: true');
    assert(Array.isArray(all.body.data.achievements), 'Response data contains achievements array');
    assert(all.body.data.achievements.length === SEEDED, `Initial seed contains ${SEEDED} achievements (got ${all.body.data.achievements.length})`);
    assert(all.body.data.pagination.total === SEEDED, `Pagination total reports ${SEEDED} achievements`);

    // Test 3: GET single achievement by ID
    const single = await makeRequest('/api/v1/achievements/ach-2026-01');
    assert(single.status === 200, 'GET /api/v1/achievements/ach-2026-01 returns 200');
    assert(single.body.data.achievement.title.includes('Faraway Hackathon'), 'Correct achievement title returned');

    // Test 4: Single achievement with non-existent ID returns 404
    const notFound = await makeRequest('/api/v1/achievements/non-existent-id-999');
    assert(notFound.status === 404, 'GET invalid ID returns 404');
    assert(notFound.body.success === false, '404 contains success: false');

    // Test 5: Category Filter
    const hackathons = await makeRequest('/api/v1/achievements?category=hackathon&limit=50');
    assert(hackathons.status === 200, 'Category filter ?category=hackathon returns 200');
    const allHackathons = hackathons.body.data.achievements.every((a) => a.category.toLowerCase() === 'hackathon');
    assert(allHackathons && hackathons.body.data.achievements.length > 0, `All returned items are hackathons (${hackathons.body.data.achievements.length} found)`);

    // Test 6: Year Filter
    const byYear = await makeRequest('/api/v1/achievements?year=2026&limit=50');
    assert(byYear.status === 200, 'Year filter ?year=2026 returns 200');
    const sameYear = byYear.body.data.achievements.every((a) => a.year === 2026);
    assert(sameYear && byYear.body.data.achievements.length > 0, `All items match year 2026 (count: ${byYear.body.data.achievements.length})`);

    // Test 7: Featured Filter
    const featured = await makeRequest('/api/v1/achievements?featured=true&limit=50');
    assert(featured.status === 200, 'Featured filter ?featured=true returns 200');
    const allFeatured = featured.body.data.achievements.every((a) => a.featured === true);
    assert(allFeatured && featured.body.data.achievements.length > 0, `Only featured items returned (${featured.body.data.achievements.length} featured items)`);

    // Test 8: Multiple Filters Together (category + year + featured)
    const multiFilter = await makeRequest('/api/v1/achievements?category=competition&year=2026&featured=true&limit=50');
    assert(multiFilter.status === 200, 'Multi-filter returns 200');
    const allMatch = multiFilter.body.data.achievements.every(
      (a) => a.category.toLowerCase() === 'competition' && a.year === 2026 && a.featured === true
    );
    assert(allMatch && multiFilter.body.data.achievements.length > 0, 'Multi-filter properly combines category, year, and featured');

    // Test 9: Search Filter
    const searchRes = await makeRequest('/api/v1/achievements?search=HackerRank&limit=50');
    assert(searchRes.status === 200, 'Search query ?search=HackerRank returns 200');
    assert(
      searchRes.body.data.achievements.some((a) => a.title.toLowerCase().includes('hackerrank') || a.summary.toLowerCase().includes('hackerrank')),
      'Search finds relevant items by title/summary/recipient'
    );

    // Test 10: Sorting (title alpha-asc)
    const sorted = await makeRequest('/api/v1/achievements?sort=title&limit=10');
    assert(sorted.status === 200, 'Sort query ?sort=title returns 200');
    const titles = sorted.body.data.achievements.map((a) => a.title);
    const isSorted = titles.slice(1).every((t, i) => titles[i].localeCompare(t) <= 0);
    assert(isSorted, 'Achievements sorted alphabetically by title');

    // Test 11: Pagination
    const page1 = await makeRequest('/api/v1/achievements?page=1&limit=5');
    const page2 = await makeRequest('/api/v1/achievements?page=2&limit=5');
    assert(page1.status === 200 && page1.body.data.achievements.length === 5, 'Page 1 returns 5 items');
    assert(page2.status === 200 && page2.body.data.achievements.length === 5, 'Page 2 returns 5 items');
    assert(page1.body.data.achievements[0].id !== page2.body.data.achievements[0].id, 'Page 1 and Page 2 contain distinct items');
    assert(page1.body.data.pagination.pages === Math.ceil(SEEDED / 5), 'Pagination reports the right number of pages for limit 5');

    // Test 12: Admin Create Achievement (POST /api/v1/achievements)
    const newAchData = {
      title: 'Global AI Championship Gold Medal 2026',
      category: 'competition',
      date: '2026-09-15',
      year: 2026,
      summary: 'Grand victory in the international collegiate AI Olympiad.',
      description: 'Extended technical triumph documentation.',
      recipient: 'AI Lab Elite Team',
      metric: 'Gold Medal Laurels (Rank 1 / 4,000 teams)',
      proofUrl: 'https://example.com/olympiad-proof',
      featured: true,
    };

    const createUnauth = await makeRequest('/api/v1/achievements', 'POST', newAchData);
    assert(createUnauth.status === 401, 'Unauthenticated POST /api/v1/achievements returns 401');

    const createMember = await makeRequest('/api/v1/achievements', 'POST', newAchData, studentToken);
    assert(createMember.status === 403, 'Non-admin member POST /api/v1/achievements returns 403 Forbidden');

    const createAdmin = await makeRequest('/api/v1/achievements', 'POST', newAchData, adminToken);
    assert(createAdmin.status === 201, 'Admin POST /api/v1/achievements returns 201 Created');
    assert(createAdmin.body.success === true, 'Admin creation returns success: true');
    assert(Boolean(createAdmin.body.data.achievement.id), 'Created achievement has an auto-generated or specified ID');
    const createdId = createAdmin.body.data.achievement.id;

    // Test 13: Validation on Create (missing required title/category/year/summary)
    const invalidCreate = await makeRequest('/api/v1/achievements', 'POST', { title: 'Missing others' }, adminToken);
    assert(invalidCreate.status === 400, 'Invalid data POST returns 400 Bad Request');

    // Test 14: Admin Update Achievement (PUT /api/v1/achievements/:id)
    const updateUnauth = await makeRequest(`/api/v1/achievements/${createdId}`, 'PUT', { metric: 'Updated' });
    assert(updateUnauth.status === 401, 'Unauthenticated PUT returns 401');

    const updateMember = await makeRequest(`/api/v1/achievements/${createdId}`, 'PUT', { metric: 'Updated' }, studentToken);
    assert(updateMember.status === 403, 'Member PUT returns 403 Forbidden');

    const updateAdmin = await makeRequest(
      `/api/v1/achievements/${createdId}`,
      'PUT',
      {
        metric: 'Updated World Rank #1 Gold Trophy',
        maliciousField: 'HACKED',
      },
      adminToken
    );
    assert(updateAdmin.status === 200, 'Admin PUT returns 200 OK');
    assert(updateAdmin.body.data.achievement.metric === 'Updated World Rank #1 Gold Trophy', 'Allowed field updated correctly');
    assert(updateAdmin.body.data.achievement.maliciousField === undefined, 'Arbitrary fields rejected / whitelisted safely');

    // Test 15: Admin Delete Achievement (DELETE /api/v1/achievements/:id)
    const deleteMember = await makeRequest(`/api/v1/achievements/${createdId}`, 'DELETE', null, studentToken);
    assert(deleteMember.status === 403, 'Member DELETE returns 403 Forbidden');

    const deleteAdmin = await makeRequest(`/api/v1/achievements/${createdId}`, 'DELETE', null, adminToken);
    assert(deleteAdmin.status === 200, 'Admin DELETE returns 200 OK');
    assert(deleteAdmin.body.success === true, 'Delete response contains success: true');

    // Verify deleted
    const verifyDel = await makeRequest(`/api/v1/achievements/${createdId}`);
    assert(verifyDel.status === 404, 'Deleted achievement now returns 404');

    console.log('===========================================================');
    console.log(`📊 TEST SUITE SUMMARY: ${passed} PASSED, ${failed} FAILED`);
    console.log('===========================================================');

    server.close();
    if (failed > 0) {
      process.exit(1);
    } else {
      process.exit(0);
    }
  } catch (err) {
    console.error('Fatal Test Suite Error:', err);
    server.close();
    process.exit(1);
  }
}

runAchievementsTestSuite();
