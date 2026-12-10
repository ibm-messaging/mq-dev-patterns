# Version Checker Report

**Generated on:** Mon  7 Dec 2026 16:19:55 GMT
**Target directory:** `mq-dev-patterns`

## Latest versions of MQ components

- **MQ Redist** : 10.0.1.0
- **MQ JMS**    : 10.0.1.0
- **MQ .Net**   : 10.0.1
- **Node**      : 2.1.10
- **Go**        : v5.7.3
- **Python**    : 2.1.2
- **Spring**    : 4.1.2

Searching for configurations under `mq-dev-patterns` with older versions...

---

### Node.js projects to update to 2.1.10 ...

- ./serverless/codeengine/clientapp/package.json from 2.0.1
- ./serverless/codeengine/eventemitter/package.json may need major update from 0.9.17
- ./ibm-messaging-mq-cloud-showcase-app/backend/AWS-showcase-backend/package.json from 2.1.9

### Node.js projects that need "allowScripts" option for ibmmq ...

- ./serverless/codeengine/clientapp/package.json needs update
- ./serverless/codeengine/eventemitter/package.json needs update

### Go projects to update to v5.7.3 ...

- ./Go/go.mod from v5.7.2
- ./Go-K8s/go.mod from v5.0.0
- ./backstage/goapi/sample.yaml from v5.6.0

### Python projects to update to 2.1.2 ...

- ./Python/uv.lock from 2.1.1

### Mentions of "pymqi" to update to "ibmmq" ...


### Java component "com.ibm.mq.jakarta.client" to update to 10.0.1.0 ...


### Java component "com.ibm.mq.allclient" to update to 10.0.1.0 ...


### Java component "mq-jms-spring-boot-starter" to update to 4.1.2 ...

- ./Spring-JMS/pom.xml from 4.1.0
- ./SpringBoot-MVC/pom.xml from 4.1.0
- ./transactions/JMS/Spring/request-response/pom.xml from 4.1.0
- ./transactions/JMS/Spring/simple/pom.xml from 4.1.0

### Java component "jmsra" to update to 10.0.1.0 ...


### .Net projects to update to 10.0.1 ...

- ./dotnet/ibmmq_samples.csproj from 9.4.2

### MQ client to update to 10.0.1.0 ...

- ./Node.js-OTel/docker-compose.yaml from 9.4.2.0
- ./Go-K8s/Dockerfile from 9.2.0.0

### Other files that might be out of date ...

- ./amqp-qpid/README.md
- ./Go-K8s/README.md
- ./README.md
- ./dotnet/README.md
- ./container/queuemanager/compose/README.md
- ./installationDocs/linuxUbuntu-installationSteps.md
- ./backstage/jmsapi/sample.yaml
- ./Node.js-OTel/docker-compose.yaml
- ./Node.js-OTel/README.md

---

Wherever possible, do not use specific versions in text files.
Appropriate substitutions include "<version>" or "latest".

**Done.**
