// Vanity grinder: finds ed25519 keypairs whose base58 pubkey STARTS WITH "fair".
// Prints one JSON line {"secret":[64],"pub":"..."} per hit, then exits.
//
// Why a numeric window instead of an encode-per-key: a 32-byte pubkey printed as
// base58 is 44 chars only if n >= 58^43, and in that case the leading digit is at
// most 58^(256/ln..) ~ 17 -> uppercase only. Any key starting with lowercase "fair"
// must therefore be a 43-char string, i.e. n in [V*58^39, (V+1)*58^39) where V is
// "fair" read as four base58 digits. Comparing 32 big-endian bytes lexicographically
// is the same as comparing the integers, so one slice compare replaces a full encode.
use ed25519_dalek::SigningKey;
use rand::rngs::OsRng;
use std::sync::atomic::{AtomicUsize, Ordering};
use std::sync::mpsc;

// 09e233211e7fa6b81ccc1dacf1cfcedefec93175da704547edd03d8000000000
const A_HEX: &str = "09e233211e7fa6b81ccc1dacf1cfcedefec93175da704547edd03d8000000000";
// 09e2333725a2db103f999cf012d70f6df07806944de7484e565f280000000000
const B_HEX: &str = "09e2333725a2db103f999cf012d70f6df07806944de7484e565f280000000000";

fn parse_hex32(s: &str) -> [u8; 32] {
    let mut out = [0u8; 32];
    let b = s.as_bytes();
    assert_eq!(b.len(), 64, "hex must be 64 chars");
    for i in 0..32 {
        out[i] = u8::from_str_radix(&s[i * 2..i * 2 + 2], 16).expect("bad hex");
    }
    out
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

    let a = parse_hex32(A_HEX);
    let b = parse_hex32(B_HEX);

    let found = AtomicUsize::new(0);
    let (tx, rx) = mpsc::channel::<(Vec<u8>, String)>();
    let target = count;

    rayon::scope(|s| {
        for _ in 0..threads {
            let tx = tx.clone();
            let found = &found;
            let a = &a;
            let b = &b;
            s.spawn(move |_| {
                let mut rng = OsRng;
                loop {
                    if found.load(Ordering::Relaxed) >= target {
                        return;
                    }
                    let sk = SigningKey::generate(&mut rng);
                    let pk = sk.verifying_key().to_bytes();
                    let p: &[u8] = pk.as_slice();
                    if p >= a.as_slice() && p < b.as_slice() {
                        let s = bs58::encode(&pk).into_string();
                        if !s.starts_with("fair") {
                            continue;
                        }
                        let n = found.fetch_add(1, Ordering::Relaxed);
                        if n < target {
                            let mut secret = sk.to_bytes().to_vec();
                            secret.extend_from_slice(&pk);
                            let _ = tx.send((secret, s));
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
