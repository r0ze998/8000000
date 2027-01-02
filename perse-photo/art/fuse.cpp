// スプラットを多くの向きから見た奥行きを1つに合わせ、表面までの距離の格子（TSDF）にする。
//   g++ -O3 -march=native -fopenmp fuse.cpp -o fuse && ./fuse near.bin out.tsdf
// RealityScan の代わり。元の写真が公開されていないので、スプラットの見た目からじかに形を起こす。
#include <algorithm>
#include <cmath>
#include <cstdint>
#include <cstdio>
#include <vector>
using namespace std;
struct G { float p[3], s[3], q[4], a, c[3]; };
struct S { float z, x, y, a, b, c, w, rx, ry; };
const double VOX = 0.09, LOW[3] = {-20, -1.2, -20}, TRUNC = 0.27;
const int NX = 445, NY = 145, NZ = 445, W = 300;

int main(int, char** v) {
  FILE* f = fopen(v[1], "rb"); fseek(f, 0, SEEK_END); long n = ftell(f) / sizeof(G); rewind(f);
  vector<G> g(n); if ((long)fread(g.data(), sizeof(G), n, f) != n) return 1; fclose(f);
  vector<float> sum((size_t)NX * NY * NZ, 0), wt((size_t)NX * NY * NZ, 0);
  struct V { double e[3], yaw, pitch; }; vector<V> views;
  for (double h : {1.5, 4.5, 9.0}) for (double x = -16; x <= 16.1; x += h > 8 ? 8 : 4) for (double z = -16; z <= 16.1; z += h > 8 ? 8 : 4)
    for (int i = 0; i < 4; i++) views.push_back({{x, h, z}, i * M_PI / 2 + 0.4, h < 2 ? 0.0 : -0.75});
  int used = 0;
  for (auto& o : views) {
    double cy = cos(o.yaw), sy = sin(o.yaw), cp = cos(o.pitch), sp = sin(o.pitch);
    double R[3] = {cy, 0, -sy}, F[3] = {-sy * cp, sp, -cy * cp}, D[3] = {-sy * sp, -cp, -cy * sp};
    double fl = W / 2.0;
    vector<S> s; s.reserve(n / 3);
    for (auto& k : g) {
      double d[3]; for (int i = 0; i < 3; i++) d[i] = k.p[i] - o.e[i];
      double x = 0, y = 0, z = 0; for (int i = 0; i < 3; i++) x += R[i] * d[i], y += D[i] * d[i], z += F[i] * d[i];
      if (z < 0.12 || z > 32 || fabs(x) > z * 1.15 || fabs(y) > z * 1.15 || k.a < 0.1) continue;
      double qw = k.q[0], qx = k.q[1], qy = k.q[2], qz = k.q[3], iz = 1 / z;
      double M[3][3] = {{1 - 2 * (qy * qy + qz * qz), 2 * (qx * qy - qw * qz), 2 * (qx * qz + qw * qy)}, {2 * (qx * qy + qw * qz), 1 - 2 * (qx * qx + qz * qz), 2 * (qy * qz - qw * qx)}, {2 * (qx * qz - qw * qy), 2 * (qy * qz + qw * qx), 1 - 2 * (qx * qx + qy * qy)}};
      double a = .3, b = 0, c = .3;
      for (int j = 0; j < 3; j++) {
        double vx = 0, vy = 0, vz = 0; for (int i = 0; i < 3; i++) vx += R[i] * M[i][j], vy += D[i] * M[i][j], vz += F[i] * M[i][j];
        double px = fl * iz * (vx - x * iz * vz) * k.s[j], py = fl * iz * (vy - y * iz * vz) * k.s[j]; a += px * px; b += px * py; c += py * py;
      }
      double de = a * c - b * b; if (de <= 0) continue;
      s.push_back({(float)z, (float)(W / 2. + fl * x * iz), (float)(W / 2. + fl * y * iz), (float)(c / de), (float)(-b / de), (float)(a / de), k.a, (float)min(2.5 * sqrt(a), 400.), (float)min(2.5 * sqrt(c), 400.)});
    }
    sort(s.begin(), s.end(), [](const S& a, const S& b) { return a.z < b.z; });
    vector<float> T(W * W, 1), Z(W * W, 0);
#pragma omp parallel for schedule(dynamic)
    for (int b0 = 0; b0 < W; b0 += 10) for (auto& k : s) {
      int y0 = max(b0, (int)ceil(k.y - k.ry)), y1 = min(min(W, b0 + 10) - 1, (int)floor(k.y + k.ry));
      for (int y = y0; y <= y1; y++) for (int x = max(0, (int)ceil(k.x - k.rx)), x1 = min(W - 1, (int)floor(k.x + k.rx)); x <= x1; x++) {
        float& t = T[y * W + x]; if (t < .5f) continue;
        float dx = x - k.x, dy = y - k.y, q = k.a * dx * dx + 2 * k.b * dx * dy + k.c * dy * dy; if (q > 6.25f) continue;
        // 透け具合が半分を切った所を、表面とみなす
        t *= 1 - k.w * exp(-.5f * q); if (t < .5f) Z[y * W + x] = k.z;
      }
    }
    vector<float> m(Z); nth_element(m.begin(), m.begin() + m.size() / 4, m.end());
    vector<float> lit; for (float z : Z) if (z > 0) lit.push_back(z);
    if (lit.size() < W * W / 8) continue;
    nth_element(lit.begin(), lit.begin() + lit.size() / 5, lit.end());
    if (lit[lit.size() / 5] < 0.55) continue; // 壁の中から見ている
    used++;
#pragma omp parallel for
    for (int k = 0; k < NZ; k++) for (int j = 0; j < NY; j++) for (int i = 0; i < NX; i++) {
      double d[3] = {LOW[0] + i * VOX - o.e[0], LOW[1] + j * VOX - o.e[1], LOW[2] + k * VOX - o.e[2]};
      double z = F[0] * d[0] + F[1] * d[1] + F[2] * d[2]; if (z < 0.3 || z > 22) continue;
      double x = (R[0] * d[0] + R[2] * d[2]) / z * fl + W / 2., y = (D[0] * d[0] + D[1] * d[1] + D[2] * d[2]) / z * fl + W / 2.;
      int xi = (int)lround(x), yi = (int)lround(y); if (xi < 0 || yi < 0 || xi >= W || yi >= W) continue;
      float seen = Z[yi * W + xi]; size_t at = ((size_t)k * NY + j) * NX + i;
      double gap = seen > 0 ? seen - z : TRUNC; if (gap < -TRUNC) continue;
      double w = seen > 0 ? 1 / (1 + 0.15 * z) : 0.15;
      sum[at] += (float)(w * min(1.0, gap / TRUNC)); wt[at] += (float)w;
    }
  }
  fprintf(stderr, "使った向き %d / %zu\n", used, views.size());
  // 一度も見えていない所は、中身が詰まっているとみなす
  for (size_t i = 0; i < sum.size(); i++) sum[i] = wt[i] > 0.05f ? sum[i] / wt[i] : -1;
  f = fopen(v[2], "wb"); fwrite(sum.data(), 4, sum.size(), f); fclose(f);
}
