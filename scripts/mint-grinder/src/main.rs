// Vanity mint grinder: finds ed25519 keypairs whose base58 pubkey ends with "fair".
// Prints one JSON line per hit: {"secret":[64 bytes],"pub":"<base58>"} then exits after --count.
// No contract involvement: the mint keypair is chosen off-chain at launch time.
use ed25519_dalek::SigningKey;
use rand::rngs::OsRng;
use std::sync::atomic::{AtomicUsize, Ordering};
use std::sync::mpsc;

const ALPHABET: &[u8] = b"123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz";
const MOD: u64 = 58 * 58 * 58 * 58; // 11,316,496

#[inline]
fn ends_fair(pk: &[u8; 32]) -> bool {
    // only the last 4 base58 digits matter: n mod 58^4, computed byte-wise (no BigInt)
    let mut rem: u64 = 0;
    for &b in pk.iter() {
        rem = (rem * 256 + b as u64) % MOD;
    }
    let mut want: u64 = 0;
    // "fair" as a base58 value, most-significant digit first
    for &c in b"fair".iter() {
        let d = ALPHABET.iter().position(|&a| a == c).unwrap() as u64;
        want = want * 58 + d;
    }
    rem == want
}

fn main() {
    let args: Vec<String> = std::env::args().collect();
    let count: usize = args
        .iter()
        .position(|a| a == "--count")
        .and_then(|i| args.get(i + 1))
        .and_then(|s| s.parse().ok())
        .unwrap_or(1);
    let threads: usize = args
        .iter()
        .position(|a| a == "--threads")
        .and_then(|i| args.get(i + 1))
        .and_then(|s| s.parse().ok())
        .unwrap_or_else(|| std::thread::available_parallelism().map(|n| n.get()).unwrap_or(4));

    let found = AtomicUsize::new(0);
    let (tx, rx) = mpsc::channel::<(Vec<u8>, String)>();
    let target = count;

    rayon::scope(|s| {
        for _ in 0..threads {
            let tx = tx.clone();
            let found = &found;
            s.spawn(move |_| {
                let mut rng = OsRng;
                loop {
                    if found.load(Ordering::Relaxed) >= target {
                        return;
                    }
                    let sk = SigningKey::generate(&mut rng);
                    let pk = sk.verifying_key().to_bytes();
                    if ends_fair(&pk) {
                        let n = found.fetch_add(1, Ordering::Relaxed);
                        if n < target {
                            let mut secret = sk.to_bytes().to_vec();
                            secret.extend_from_slice(&pk);
                            let _ = tx.send((secret, bs58::encode(pk).into_string()));
                        }
                    }
                }
            });
        }
    });
    drop(tx);

    let mut got = 0;
    while got < target {
        match rx.recv() {
            Ok((secret, pubk)) => {
                let v = serde_json::json!({ "secret": secret, "pub": pubk });
                println!("{}", v);
                got += 1;
            }
            Err(_) => break,
        }
    }
}