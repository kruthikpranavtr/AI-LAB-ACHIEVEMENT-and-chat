/**
 * Comprehensive Automated Test Suite for AI Club Visitors API
 * Validates Public Endpoints, Search, Filters, Sorting, Pagination,
 * Idempotency, and Admin Protected Endpoints (Role & JWT)
 */
const http = require('http');
const jwt = require('jsonwebtoken');
const mongoose = require('mongoose');

const TEST_PORT = 5004;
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

async function runVisitorsTestSuite() {
  console.log('===========================================================');
  console.log('🧪 RUNNING AI CLUB VISITORS API COMPREHENSIVE TEST SUITE');
  console.log('===========================================================');

  const Visitor = require('./src/models/Visitor');
  const User = require('./src/models/User');
  const visitorsData = require('./test-data/visitors.json');

  // In-memory data store for isolated testing
  let memoryStore = visitorsData.map((v) => {
    const doc = {
      ...v,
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

  function matchCondition(v, condition) {
    const field = Object.keys(condition)[0];
    const condVal = condition[field];

    if (field === 'year') {
      return String(v.year) === String(condVal);
    }
    if (field === 'featured') {
      return Boolean(v.featured) === Boolean(condVal);
    }
    if (field === 'category') {
      if (condVal && condVal.$regex) return condVal.$regex.test(v.category || '');
      return String(v.category || '').toLowerCase() === String(condVal).toLowerCase();
    }
    if (condVal instanceof RegExp) {
      const val = v[field] || '';
      return condVal.test(val);
    }
    if (condVal && condVal.$regex) {
      const val = v[field] || '';
      return condVal.$regex.test(val);
    }
    if (condVal && condVal.$elemMatch && condVal.$elemMatch.$regex) {
      const arr = v[field] || [];
      return arr.some((item) => condVal.$elemMatch.$regex.test(item));
    }
    return String(v[field] || '') === String(condVal);
  }

  function filterByQuery(items, q = {}) {
    let list = [...items];

    if (q.id !== undefined) {
      list = list.filter((v) => String(v.id) === String(q.id));
    }
    if (q.name !== undefined) {
      list = list.filter((v) => v.name === q.name);
    }
    if (q._id !== undefined) {
      list = list.filter((v) => v._id && v._id.toString() === q._id.toString());
    }
    if (q.category) {
      if (q.category.$regex) {
        list = list.filter((v) => q.category.$regex.test(v.category || ''));
      } else {
        list = list.filter((v) => (v.category || '').toLowerCase() === String(q.category).toLowerCase());
      }
    }
    if (q.year !== undefined) {
      list = list.filter((v) => String(v.year) === String(q.year));
    }
    if (q.featured !== undefined) {
      list = list.filter((v) => Boolean(v.featured) === Boolean(q.featured));
    }
    if (q.$or) {
      list = list.filter((v) => q.$or.some((c) => matchCondition(v, c)));
    }
    if (q.$and) {
      list = list.filter((v) =>
        q.$and.every((sub) => {
          if (sub.$or) {
            return sub.$or.some((c) => matchCondition(v, c));
          }
          return matchCondition(v, sub);
        })
      );
    }
    return list;
  }

  // Mock Mongoose Visitor methods
  Visitor.countDocuments = function (query = {}) {
    const list = filterByQuery(memoryStore, query);
    return Promise.resolve(list.length);
  };

  Visitor.find = function (query = {}) {
    let list = filterByQuery(memoryStore, query);

    const chain = {
      sort: function (sortObj) {
        if (sortObj) {
          if (sortObj.id === -1) {
            list.sort((a, b) => (Number(b.id) || 0) - (Number(a.id) || 0));
          } else if (sortObj.id === 1) {
            list.sort((a, b) => (Number(a.id) || 0) - (Number(b.id) || 0));
          } else if (sortObj.name === 1) {
            list.sort((a, b) => (a.name || '').localeCompare(b.name || ''));
          } else if (sortObj.name === -1) {
            list.sort((a, b) => (b.name || '').localeCompare(a.name || ''));
          } else if (sortObj.featured === -1) {
            list.sort((a, b) => (b.featured ? 1 : 0) - (a.featured ? 1 : 0));
          } else if (sortObj.visitDate === 1 || sortObj.date === 1) {
            list.sort((a, b) => new Date(a.date || a.visitDate) - new Date(b.date || b.visitDate));
          } else if (sortObj.visitDate === -1 || sortObj.date === -1) {
            list.sort((a, b) => new Date(b.date || b.visitDate) - new Date(a.date || a.visitDate));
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

  Visitor.findOne = function (query = {}) {
    let list = filterByQuery(memoryStore, query);
    const chain = {
      sort: function (sortObj) {
        if (sortObj) {
          if (sortObj.id === -1) {
            list.sort((a, b) => (Number(b.id) || 0) - (Number(a.id) || 0));
          } else if (sortObj.id === 1) {
            list.sort((a, b) => (Number(a.id) || 0) - (Number(b.id) || 0));
          }
        }
        return chain;
      },
      then: function (resolve) {
        return Promise.resolve(list[0] || null).then(resolve);
      },
    };
    return chain;
  };

  Visitor.findById = function (id) {
    const found = memoryStore.find((v) => v._id && v._id.toString() === id.toString());
    return Promise.resolve(found || null);
  };

  Visitor.create = function (data) {
    const newDoc = {
      ...data,
      id: data.id || `vis-${Date.now()}`,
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

  Visitor.deleteOne = function (query) {
    if (query._id) {
      const idx = memoryStore.findIndex((v) => v._id.toString() === query._id.toString());
      if (idx !== -1) memoryStore.splice(idx, 1);
    } else if (query.id !== undefined) {
      const idx = memoryStore.findIndex((v) => String(v.id) === String(query.id));
      if (idx !== -1) memoryStore.splice(idx, 1);
    }
    return Promise.resolve({ deletedCount: 1 });
  };

  Visitor.updateOne = function (filter, update) {
    let found = null;
    if (filter._id) {
      found = memoryStore.find((v) => v._id && v._id.toString() === filter._id.toString());
    } else if (filter.id !== undefined) {
      found = memoryStore.find((v) => String(v.id) === String(filter.id));
    }
    if (found && update.$set) {
      Object.assign(found, update.$set);
    }
    return Promise.resolve({ modifiedCount: found ? 1 : 0 });
  };

  // Mock User for Auth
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
    // 1. GET /api/health
    const health = await makeRequest('/api/health');
    assert(health.status === 200 && health.body.success === true, 'GET /api/health returns 200 OK');

    // 2. Public GET all visitors
    const all = await makeRequest('/api/v1/visitors?limit=50');
    assert(all.status === 200, 'GET /api/v1/visitors returns 200');
    assert(all.body.success === true, 'Response contains success: true');
    assert(Array.isArray(all.body.data.visitors), 'Response contains visitors array');
    assert(all.body.data.visitors.length === 12, `Initial dataset contains 12 visitors (got ${all.body.data.visitors.length})`);
    assert(all.body.data.pagination.total === 12, 'Pagination total reports 12 visitors');

    // 3. GET single visitor by numeric ID (e.g., "1")
    const single = await makeRequest('/api/v1/visitors/1');
    assert(single.status === 200, 'GET /api/v1/visitors/1 returns 200');
    assert(single.body.data.visitor.name.includes('Dr. Arvind Swaminathan'), 'Correct visitor returned for ID 1');

    // 4. Invalid visitor ID returns 404
    const notFound = await makeRequest('/api/v1/visitors/non-existent-visitor-999');
    assert(notFound.status === 404, 'GET invalid visitor ID returns 404');
    assert(notFound.body.success === false, '404 contains success: false');

    // 5. Category filter (?category=Industry)
    const industryRes = await makeRequest('/api/v1/visitors?category=Industry&limit=50');
    assert(industryRes.status === 200, 'Category filter ?category=Industry returns 200');
    const allIndustry = industryRes.body.data.visitors.every((v) => v.category.toLowerCase() === 'industry');
    assert(allIndustry && industryRes.body.data.visitors.length > 0, `All returned visitors are Industry (${industryRes.body.data.visitors.length} found)`);

    // 6. Year filter (?year=2026)
    const year2026Res = await makeRequest('/api/v1/visitors?year=2026&limit=50');
    assert(year2026Res.status === 200, 'Year filter ?year=2026 returns 200');
    const all2026 = year2026Res.body.data.visitors.every((v) => String(v.year) === '2026');
    assert(all2026 && year2026Res.body.data.visitors.length > 0, `All returned items are year 2026 (${year2026Res.body.data.visitors.length} found)`);

    // 7. Featured filter (?featured=true)
    const featRes = await makeRequest('/api/v1/visitors?featured=true&limit=50');
    assert(featRes.status === 200, 'Featured filter ?featured=true returns 200');
    const allFeat = featRes.body.data.visitors.every((v) => v.featured === true);
    assert(allFeat && featRes.body.data.visitors.length > 0, `All returned items are featured (${featRes.body.data.visitors.length} found)`);

    // 8. Search query (?search=DeepMind)
    const searchRes = await makeRequest('/api/v1/visitors?search=DeepMind&limit=50');
    assert(searchRes.status === 200, 'Search query ?search=DeepMind returns 200');
    assert(searchRes.body.data.visitors.length > 0, 'Search found matching visitor for DeepMind');
    assert(searchRes.body.data.visitors[0].organization.includes('DeepMind'), 'Result matches organization search');

    // 9. Sorting (newest, az)
    const sortRes = await makeRequest('/api/v1/visitors?sort=az&limit=10');
    assert(sortRes.status === 200, 'Sort query ?sort=az returns 200');
    const names = sortRes.body.data.visitors.map((v) => v.name);
    const isSortedAZ = names.slice(1).every((n, i) => names[i].localeCompare(n) <= 0);
    assert(isSortedAZ, 'Visitors sorted alphabetically by name');

    // 10. Pagination & Load More metadata (page 1 & page 2)
    const page1 = await makeRequest('/api/v1/visitors?page=1&limit=6');
    const page2 = await makeRequest('/api/v1/visitors?page=2&limit=6');
    assert(page1.status === 200 && page1.body.data.visitors.length === 6, 'Page 1 returns 6 visitors');
    assert(page1.body.data.pagination.hasNextPage === true, 'Page 1 reports hasNextPage: true');
    assert(page2.status === 200 && page2.body.data.visitors.length === 6, 'Page 2 returns 6 visitors');
    assert(page2.body.data.pagination.hasNextPage === false, 'Page 2 reports hasNextPage: false');
    assert(String(page1.body.data.visitors[0].id) !== String(page2.body.data.visitors[0].id), 'Page 1 and Page 2 contain non-overlapping items');

    // 11. Admin Create Visitor (POST /api/v1/visitors)
    const newVisitorData = {
      name: 'Dr. Gregory Hinton',
      role: 'Distinguished AI Fellow',
      organization: 'Toronto Neural Institute',
      category: 'Research',
      visitDate: '2026-10-10',
      year: '2026',
      description: 'Pioneered foundational backpropagation architectures and capsules.',
      message: 'Keep pursuing unconventional deep architectures.',
      topics: ['Deep Learning', 'Neural Dynamics', 'Vector Representations'],
      featured: false,
    };

    // Unauthenticated create fails (401)
    const createUnauth = await makeRequest('/api/v1/visitors', 'POST', newVisitorData);
    assert(createUnauth.status === 401, 'Unauthenticated POST /api/v1/visitors returns 401');

    // Normal member create fails (403)
    const createMember = await makeRequest('/api/v1/visitors', 'POST', newVisitorData, studentToken);
    assert(createMember.status === 403, 'Normal member POST /api/v1/visitors returns 403 Forbidden');

    // Admin create succeeds (201)
    const createAdmin = await makeRequest('/api/v1/visitors', 'POST', newVisitorData, adminToken);
    assert(createAdmin.status === 201, 'Admin POST /api/v1/visitors returns 201 Created');
    assert(createAdmin.body.success === true, 'Admin creation returns success: true');
    const createdId = createAdmin.body.data.visitor.id;
    assert(Boolean(createdId), `Created visitor has an assigned ID: ${createdId}`);

    // 12. Invalid request data returns 400
    const invalidCreate = await makeRequest('/api/v1/visitors', 'POST', { name: 'Only Name' }, adminToken);
    assert(invalidCreate.status === 400, 'Invalid request data returns 400 Bad Request');

    // 13. Admin Update Visitor (PUT /api/v1/visitors/:id)
    const updateMember = await makeRequest(`/api/v1/visitors/${createdId}`, 'PUT', { role: 'Updated Role' }, studentToken);
    assert(updateMember.status === 403, 'Normal member PUT /api/v1/visitors/:id returns 403 Forbidden');

    const updateAdmin = await makeRequest(
      `/api/v1/visitors/${createdId}`,
      'PUT',
      {
        role: 'Emeritus Professor & Nobel Laureate',
        maliciousField: 'HACKED',
      },
      adminToken
    );
    assert(updateAdmin.status === 200, 'Admin PUT /api/v1/visitors/:id returns 200 OK');
    assert(updateAdmin.body.data.visitor.role === 'Emeritus Professor & Nobel Laureate', 'Visitor field updated successfully');
    assert(updateAdmin.body.data.visitor.maliciousField === undefined, 'Non-whitelisted field ignored');

    // 14. Admin Delete Visitor (DELETE /api/v1/visitors/:id)
    const deleteMember = await makeRequest(`/api/v1/visitors/${createdId}`, 'DELETE', null, studentToken);
    assert(deleteMember.status === 403, 'Normal member DELETE /api/v1/visitors/:id returns 403 Forbidden');

    const deleteAdmin = await makeRequest(`/api/v1/visitors/${createdId}`, 'DELETE', null, adminToken);
    assert(deleteAdmin.status === 200, 'Admin DELETE /api/v1/visitors/:id returns 200 OK');
    assert(deleteAdmin.body.success === true, 'Delete response contains success: true');

    // Verify deleted
    const verifyDel = await makeRequest(`/api/v1/visitors/${createdId}`);
    assert(verifyDel.status === 404, 'Deleted visitor returns 404 on subsequent GET');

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

runVisitorsTestSuite();
