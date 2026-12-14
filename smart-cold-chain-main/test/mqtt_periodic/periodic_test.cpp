#include <cassert>
#include <cstdio>
#include <string>
#include "mqtt_periodic.h"

static void idFor(unsigned n, char id[37]) {
  snprintf(id, 37, "00000000-0000-4000-8000-%012u", n);
}

int main() {
  using namespace MqttPeriodic;
  Run run;
  assert(run.takeDue(9999, true) == 0);
  for (unsigned n=1; n<=60; ++n) {
    assert(run.takeDue(n*10000, true) == n);
    char id[37]; idFor(n,id);
    assert(run.claim(id,n*10000+750));
    assert(!run.claim(id,n*10000+751)); // no second publish of a claimed sample
    JsonDocument d;
    buildTelemetry(d,"c5caccdd-614a-4e1b-8f3b-51b3dfedf092",id,n,n*10000+750,
      "2026-12-06T09:31:31Z",n%2 ? MqttTest::classifyTemperature(25.5f) : MqttTest::temperatureError("not_found"));
    assert(d["sequence_no"]==n && d["is_backfill"]==false);
    assert(d["humidity_pct"].isNull() && d["door_open"].isNull());
    assert(d["gps"]["fix"]==false && d["gps"]["lat"].isNull());
    std::string line; serializeJson(d,line); puts(line.c_str());
  }
  assert(run.attempts==60 && run.dropped==0 && run.complete());
  assert(run.takeDue(610000,true)==0 && run.takeDue(999999999,true)==0);
  Run outage;
  assert(outage.takeDue(10000,false)==0 && outage.dropped==1);
  assert(outage.takeDue(45000,true)==4 && outage.dropped==3); // skip overdue slots, no catch-up burst
  char id[37]; idFor(4,id); assert(outage.claim(id,45750));
  assert(outage.takeDue(45999,true)==0);
  assert(outage.takeDue(50000,true)==5);
  assert(!outage.claim(id,50750)); // message ID cannot be reused
  outage.discardPending(); assert(outage.dropped==4);
  assert(outage.takeDue(60000,true)==6);
  assert(outage.takeDue(70000,false)==0 && outage.dropped==6); // pending reading + offline slot
  assert(outage.takeDue(600000,false)==0 && outage.complete());
  assert(outage.attempts==1 && outage.dropped==59);
  assert(!outage.settled(45750+14999) && outage.settled(45750+15000));
  JsonDocument ack;
  ack["schema_version"]=1; ack["device_code"]="CT-001";
  ack["kind"]="telemetry"; ack["message_id"]=id;
  ack["device_code"]="SIM-01"; assert(outage.acknowledge(ack)==0);
  ack["device_code"]="CT-001"; ack["kind"]="event"; assert(outage.acknowledge(ack)==0);
  ack["kind"]="telemetry"; assert(outage.acknowledge(ack)==4);
  assert(outage.acknowledge(ack)==0 && outage.settled(45751));
  Run offline;
  for(unsigned n=1;n<=60;++n) offline.takeDue(n*10000,false);
  assert(offline.complete() && offline.attempts==0 && offline.dropped==60 && offline.settled(600000));
}
