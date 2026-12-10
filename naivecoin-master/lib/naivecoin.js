const HttpServer = require('./httpServer');
const Blockchain = require('./blockchain');
const Operator = require('./operator');
const Miner = require('./miner');
const Node = require('./node');
const Db = require('./util/db');
const CryptoUtil = require('./util/cryptoUtil');
const R = require('ramda');
const { generateMnemonic } = require('./util/mnemonic');

// Each node has its own wallet. It mines to this address and pays users from it.
function getMinerWallet(operator, name) {
    const filePath = 'data/' + name + '/miner.json';
    const db = new Db(filePath, null);
    const stored = db.read() || {};
    const mnemonic = stored.mnemonic || generateMnemonic(12);

    const passwordHash = CryptoUtil.hash(mnemonic);
    let wallet = R.find((item) => item.passwordHash === passwordHash, operator.getWallets());
    if (wallet == null) wallet = operator.createWalletFromPassword(mnemonic);

    let address = wallet.getAddresses()[0];
    if (address == null) address = operator.generateAddressForWallet(wallet.id);

    db.write({ mnemonic, walletId: wallet.id, address });
    return { walletId: wallet.id, mnemonic, address };
}

module.exports = function naivecoin(host, port, peers, logLevel, name) {
    host = process.env.HOST || host || 'localhost';
    port = process.env.PORT || process.env.HTTP_PORT || port || 3001;
    peers = (process.env.PEERS ? process.env.PEERS.split(',') : peers || []);
    peers = peers.map((peer) => { return { url: peer }; });
    logLevel = (process.env.LOG_LEVEL ? process.env.LOG_LEVEL : logLevel || 6);    
    name = process.env.NAME || name || '1';

    require('./util/consoleWrapper.js')(name, logLevel);

    console.info(`Starting node ${name}`);

    let blockchain = new Blockchain(name);
    let operator = new Operator(name, blockchain);
    let miner = new Miner(blockchain, logLevel);
    let node = new Node(host, port, peers, blockchain);
    let httpServer = new HttpServer(node, blockchain, operator, miner);

    miner.wallet = getMinerWallet(operator, name);

    console.info(`Node wallet address: ${miner.wallet.address}`);
    console.info(`Node wallet recovery words: ${miner.wallet.mnemonic} (keep them secret)`);

    httpServer.listen(host, port).then(() => {
        console.info(`Mining is manual: open http://${host}:${port}/miner and click the button.`);
    });
};
